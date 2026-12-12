package main

import (
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/netip"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/oschwald/maxminddb-golang/v2"
)

const geoEndpoint = "https://download.db-ip.com/free"

var geoReleasePattern = regexp.MustCompile(`^\d{4}-(?:0[1-9]|1[0-2])(?:-[0-9]+)?$`)
var errGeoReleaseMissing = errors.New("DB-IP release is not published")

type geoDatabases struct {
	mu     sync.RWMutex
	active geoRelease
}

type geoRelease struct {
	month     string
	city, asn *maxminddb.Reader
}

func (r geoRelease) close() {
	if r.city != nil {
		_ = r.city.Close()
	}
	if r.asn != nil {
		_ = r.asn.Close()
	}
}

type geoName struct {
	Names map[string]string `maxminddb:"names"`
}

type geoCity struct {
	Country struct {
		Code string `maxminddb:"iso_code"`
		geoName
	} `maxminddb:"country"`
	City         geoName   `maxminddb:"city"`
	Subdivisions []geoName `maxminddb:"subdivisions"`
}

type geoASN struct {
	ASN          uint32 `maxminddb:"autonomous_system_number"`
	Organization string `maxminddb:"autonomous_system_organization"`
}

type ipResult struct {
	IP           string `json:"ip"`
	Version      int    `json:"version"`
	Scope        string `json:"scope"`
	CountryCode  string `json:"countryCode,omitempty"`
	Country      string `json:"country,omitempty"`
	Region       string `json:"region,omitempty"`
	City         string `json:"city,omitempty"`
	ASN          uint32 `json:"asn,omitempty"`
	Organization string `json:"organization,omitempty"`
	Source       string `json:"source,omitempty"`
	DatabaseDate string `json:"databaseDate,omitempty"`
}

var ipDocumentation = mustPrefixes("192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "2001:db8::/32", "3fff::/20")
var ipShared = netip.MustParsePrefix("100.64.0.0/10")
var ipBroadcast = netip.MustParseAddr("255.255.255.255")

func ipScope(ip netip.Addr) string {
	switch {
	case ip.IsUnspecified():
		return "unspecified"
	case ip.IsLoopback():
		return "loopback"
	case ip.IsPrivate():
		return "private"
	case ip.IsLinkLocalUnicast():
		return "link_local"
	case ip.IsMulticast():
		return "multicast"
	case ip == ipBroadcast:
		return "broadcast"
	case inPrefixes(ip, ipDocumentation):
		return "documentation"
	case ipShared.Contains(ip):
		return "shared"
	case isPublicIP(ip):
		return "public"
	default:
		return "reserved"
	}
}

func (g *geoDatabases) lookup(ip netip.Addr) outcome {
	result := ipResult{IP: ip.String(), Version: 6, Scope: ipScope(ip)}
	if ip.Is4() {
		result.Version = 4
	}
	if result.Scope != "public" {
		return outcome{value: result}
	}
	g.mu.RLock()
	defer g.mu.RUnlock()
	if g.active.city == nil || g.active.asn == nil {
		return outcome{err: errGeoNotReady}
	}
	var location geoCity
	var network geoASN
	if g.active.city.Lookup(ip).Decode(&location) != nil || g.active.asn.Lookup(ip).Decode(&network) != nil {
		return outcome{err: errGeoNotReady}
	}
	result.CountryCode, result.Country = location.Country.Code, location.Country.Names["en"]
	result.City = location.City.Names["en"]
	if len(location.Subdivisions) > 0 {
		result.Region = location.Subdivisions[0].Names["en"]
	}
	result.ASN, result.Organization = network.ASN, network.Organization
	result.Source, result.DatabaseDate = "DB-IP Lite", g.active.month
	return outcome{value: result}
}

func (g *geoDatabases) month() string {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return g.active.month
}

func (g *geoDatabases) install(release geoRelease) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.active.close()
	g.active = release
}

func openGeoRelease(dir, month string, verify bool) (geoRelease, error) {
	open := func(kind string) (*maxminddb.Reader, error) {
		r, err := maxminddb.Open(filepath.Join(dir, kind+".mmdb"))
		if err != nil {
			return nil, err
		}
		if !strings.HasPrefix(r.Metadata.DatabaseType, "DBIP-") || !strings.Contains(strings.ToLower(r.Metadata.DatabaseType), kind) || r.Metadata.IPVersion != 6 {
			_ = r.Close()
			return nil, fmt.Errorf("unexpected DB-IP %s database metadata", kind)
		}
		if verify {
			if err := r.Verify(); err != nil {
				_ = r.Close()
				return nil, fmt.Errorf("verify DB-IP %s: %w", kind, err)
			}
		}
		return r, nil
	}
	city, err := open("city")
	if err != nil {
		return geoRelease{}, err
	}
	asn, err := open("asn")
	if err != nil {
		_ = city.Close()
		return geoRelease{}, err
	}
	return geoRelease{month, city, asn}, nil
}

func (g *geoDatabases) load(dir string, now time.Time) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, entry := range slices.Backward(entries) {
		name := entry.Name()
		if entry.IsDir() && geoReleasePattern.MatchString(name) && name[:7] <= now.UTC().Format("2006-01") {
			if release, err := openGeoRelease(filepath.Join(dir, name), name[:7], false); err == nil {
				g.install(release)
				return nil
			}
		}
	}
	return errors.New("no usable DB-IP City and ASN release pair")
}

func (g *geoDatabases) update(ctx context.Context, client *http.Client, base, dir string, now time.Time) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	// Starting from the first avoids AddDate rolling over in short months.
	month := time.Date(now.UTC().Year(), now.UTC().Month(), 1, 0, 0, 0, 0, time.UTC)
	for i := range 3 {
		version := month.AddDate(0, -i, 0).Format("2006-01")
		if active := g.month(); active != "" && active >= version {
			return nil
		}
		release, err := downloadGeoRelease(ctx, client, base, dir, version)
		if errors.Is(err, errGeoReleaseMissing) {
			continue
		}
		if err != nil {
			return fmt.Errorf("update DB-IP %s: %w", version, err)
		}
		g.install(release)
		return nil
	}
	return errGeoReleaseMissing
}

func downloadGeoRelease(ctx context.Context, client *http.Client, base, dir, month string) (geoRelease, error) {
	stage, err := os.MkdirTemp(dir, ".stage-")
	if err != nil {
		return geoRelease{}, err
	}
	defer os.RemoveAll(stage)
	for _, kind := range []string{"city", "asn"} {
		endpoint := fmt.Sprintf("%s/dbip-%s-lite-%s.mmdb.gz", base, kind, month)
		if err := downloadGeoFile(ctx, client, endpoint, filepath.Join(stage, kind+".mmdb")); err != nil {
			return geoRelease{}, err
		}
	}
	release, err := openGeoRelease(stage, month, true)
	if err != nil {
		return geoRelease{}, err
	}
	final := filepath.Join(dir, month+"-"+strings.TrimPrefix(filepath.Base(stage), ".stage-"))
	if err := os.Rename(stage, final); err != nil {
		release.close()
		return geoRelease{}, err
	}
	return release, nil
}

func downloadGeoFile(ctx context.Context, client *http.Client, endpoint, dst string) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return errGeoReleaseMissing
	}
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("DB-IP download HTTP %d", resp.StatusCode)
	}
	const compressedLimit = 150 << 20
	const databaseLimit = 400 << 20
	if resp.ContentLength > compressedLimit {
		return errors.New("compressed DB-IP database too large")
	}
	compressed := &io.LimitedReader{R: resp.Body, N: compressedLimit + 1}
	gzipReader, err := gzip.NewReader(compressed)
	if err != nil {
		return err
	}
	defer gzipReader.Close()
	f, err := os.OpenFile(dst, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return err
	}
	defer f.Close()
	size, err := io.Copy(f, io.LimitReader(gzipReader, databaseLimit+1))
	if err != nil {
		return err
	}
	if size > databaseLimit || compressed.N == 0 {
		return errors.New("DB-IP database too large")
	}
	if err := f.Sync(); err != nil {
		return err
	}
	return f.Close()
}

func (g *geoDatabases) maintain(ctx context.Context, logger *slog.Logger, client *http.Client, dir string) {
	for {
		old := g.month()
		delay := 12 * time.Hour
		if err := g.update(ctx, client, geoEndpoint, dir, time.Now()); err != nil && ctx.Err() == nil {
			logger.Warn("DB-IP update unavailable", "error", err, "active_month", old)
			delay = 30 * time.Minute
			if old == "" {
				delay = 5 * time.Minute
			}
		} else if month := g.month(); month != old {
			logger.Info("DB-IP databases updated", "month", month)
		}
		timer := time.NewTimer(delay)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}
	}
}
