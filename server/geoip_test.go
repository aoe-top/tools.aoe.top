package main

import (
	"compress/gzip"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"
)

func TestIPScope(t *testing.T) {
	for addr, want := range map[string]string{
		"0.0.0.0": "unspecified", "::": "unspecified", "127.0.0.1": "loopback", "::1": "loopback",
		"192.168.1.1": "private", "fc00::1": "private", "169.254.1.1": "link_local", "fe80::1": "link_local",
		"100.64.0.1": "shared", "255.255.255.255": "broadcast", "224.1.1.1": "multicast", "ff02::1": "multicast",
		"203.0.113.1": "documentation", "2001:db8::1": "documentation", "3fff::1": "documentation",
		"198.18.1.1": "reserved", "2001:2::1": "reserved", "8.8.8.8": "public", "2606:4700:4700::1111": "public",
	} {
		if got := ipScope(netip.MustParseAddr(addr)); got != want {
			t.Errorf("ipScope(%s) = %q, want %q", addr, got, want)
		}
	}
	if got, ok := parseIP("::ffff:8.8.8.8"); !ok || got.String() != "8.8.8.8" {
		t.Fatalf("IPv4 mapped address = %s, valid=%v", got, ok)
	}
}

func TestGeoUpdaterRejectsIncompleteOrCorruptPair(t *testing.T) {
	for _, tc := range []struct {
		name          string
		active        string
		missingMonth  string
		expectedPaths []string
	}{
		{"bootstrap fallback", "", "2026-06", []string{
			"/dbip-city-lite-2026-06.mmdb.gz", "/dbip-city-lite-2026-05.mmdb.gz", "/dbip-asn-lite-2026-05.mmdb.gz",
		}},
		{"maintains previous release", "2026-05", "", []string{
			"/dbip-city-lite-2026-06.mmdb.gz", "/dbip-asn-lite-2026-06.mmdb.gz",
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var paths []string
			s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				paths = append(paths, r.URL.Path)
				if r.URL.Path == "/dbip-city-lite-"+tc.missingMonth+".mmdb.gz" {
					http.NotFound(w, r)
					return
				}
				zip := gzip.NewWriter(w)
				_, _ = zip.Write([]byte("not an MMDB database"))
				_ = zip.Close()
			}))
			defer s.Close()
			dir := t.TempDir()
			geo := &geoDatabases{active: geoRelease{month: tc.active}}
			if err := geo.update(t.Context(), s.Client(), s.URL, dir, time.Date(2026, 6, 30, 0, 0, 0, 0, time.UTC)); err == nil {
				t.Fatal("corrupt database was accepted")
			}
			if entries, err := os.ReadDir(dir); err != nil || len(entries) != 0 || geo.month() != tc.active || !reflect.DeepEqual(paths, tc.expectedPaths) {
				t.Fatalf("dir=%v, error=%v, active=%q, paths=%v", entries, err, geo.month(), paths)
			}
		})
	}
}

func TestDownloadedGeoData(t *testing.T) {
	dir := os.Getenv("TEST_GEOIP_DIR")
	if dir == "" {
		t.Skip("set TEST_GEOIP_DIR to test a downloaded DB-IP release")
	}
	geo := new(geoDatabases)
	defer geo.install(geoRelease{})
	if err := geo.load(dir, time.Now()); err != nil {
		t.Fatal(err)
	}
	for raw, wantASN := range map[string]uint32{"8.8.8.8": 15169, "2606:4700:4700::1111": 13335} {
		ip := netip.MustParseAddr(raw)
		out := geo.lookup(ip)
		if got, ok := out.value.(ipResult); !ok || got.Scope != "public" || got.IP != raw || got.ASN != wantASN || got.CountryCode == "" || got.Region == "" || got.City == "" || got.Organization == "" || got.DatabaseDate != geo.month() {
			t.Fatalf("live data for %s: %+v, error=%+v", raw, out.value, out.err)
		}
	}
	var requests int
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests++
		kind := "city"
		if filepath.Base(r.URL.Path) == "dbip-asn-lite-"+geo.month()+".mmdb.gz" {
			kind = "asn"
		}
		entries, err := os.ReadDir(dir)
		if err != nil {
			w.WriteHeader(500)
			return
		}
		for _, entry := range entries {
			if !entry.IsDir() || !geoReleasePattern.MatchString(entry.Name()) || entry.Name()[:7] != geo.month() {
				continue
			}
			f, err := os.Open(filepath.Join(dir, entry.Name(), kind+".mmdb"))
			if err == nil {
				defer f.Close()
				zip, _ := gzip.NewWriterLevel(w, gzip.BestSpeed)
				_, _ = f.WriteTo(zip)
				_ = zip.Close()
				return
			}
		}
		w.WriteHeader(404)
	}))
	defer s.Close()
	month, err := time.Parse("2006-01", geo.month())
	if err != nil {
		t.Fatal(err)
	}
	target := t.TempDir()
	var installed geoDatabases
	defer installed.install(geoRelease{})
	if err := installed.update(t.Context(), s.Client(), s.URL, target, month); err != nil {
		t.Fatal(err)
	}
	if err := installed.update(t.Context(), s.Client(), s.URL, target, month); err != nil || requests != 2 {
		t.Fatalf("current release was downloaded again: requests=%d err=%v", requests, err)
	}
	var restarted geoDatabases
	defer restarted.install(geoRelease{})
	if err := restarted.load(target, month); err != nil || restarted.month() != geo.month() {
		t.Fatalf("restart read %q, expected %q: %v", restarted.month(), geo.month(), err)
	}
}
