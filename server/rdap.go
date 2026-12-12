package main

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"

	"golang.org/x/net/publicsuffix"
	"golang.org/x/sync/singleflight"
)

const rdapBootstrap = "https://data.iana.org/rdap/dns.json"

type rdapLookup struct {
	client    *http.Client
	bootstrap string
	whois     whoisLookup
	mu        sync.RWMutex
	services  map[string][]string
	expires   time.Time
	retry     time.Time
	refresh   singleflight.Group
}

type registrationResult struct {
	Domain       string   `json:"domain"`
	Source       string   `json:"source"`
	Registry     string   `json:"registry"`
	Registrar    string   `json:"registrar,omitempty"`
	Statuses     []string `json:"statuses"`
	Nameservers  []string `json:"nameservers"`
	RegisteredAt string   `json:"registeredAt,omitempty"`
	UpdatedAt    string   `json:"updatedAt,omitempty"`
	ExpiresAt    string   `json:"expiresAt,omitempty"`
}

func registrationDomain(domain string) string {
	for name, child := domain, ""; ; {
		suffix, icann := publicsuffix.PublicSuffix(name)
		if icann {
			if name == suffix && child != "" {
				return child
			}
			if name != suffix {
				registered, err := publicsuffix.EffectiveTLDPlusOne(name)
				if err != nil {
					return domain
				}
				return registered
			}
		}
		_, parent, ok := strings.Cut(name, ".")
		if !ok {
			return domain
		}
		name, child = parent, name
	}
}

func newRegistration(domain, source, registry string) registrationResult {
	return registrationResult{Domain: domain, Source: source, Registry: registry, Statuses: []string{}, Nameservers: []string{}}
}

func (l *rdapLookup) domain(ctx context.Context, domain string) (outcome, time.Duration) {
	tld := domain[strings.LastIndexByte(domain, '.')+1:]
	services, err := l.endpoints(ctx, domain)
	if err != nil {
		return outcome{err: err}, 0
	}
	if len(services) == 0 {
		return l.whois.domain(ctx, domain, tld)
	}
	problem := errUpstream
	for _, service := range services {
		val := l.query(ctx, service, domain)
		switch val.err {
		case nil:
			return val, 10 * time.Minute
		case errNotFound:
			return val, time.Minute
		default:
			problem = val.err
		}
		if ctx.Err() != nil {
			break
		}
	}
	return outcome{err: problem}, 0
}

func (l *rdapLookup) endpoints(ctx context.Context, domain string) ([]string, *apiError) {
	l.mu.RLock()
	if time.Now().Before(l.expires) || l.services != nil && time.Now().Before(l.retry) {
		services := registryEndpoints(l.services, domain)
		l.mu.RUnlock()
		return services, nil
	}
	l.mu.RUnlock()
	_, err, _ := l.refresh.Do("bootstrap", func() (any, error) {
		l.mu.RLock()
		fresh := time.Now().Before(l.expires) || l.services != nil && time.Now().Before(l.retry)
		l.mu.RUnlock()
		if fresh {
			return nil, nil
		}
		services, err := l.fetchBootstrap(ctx)
		l.mu.Lock()
		defer l.mu.Unlock()
		if err == nil {
			l.services, l.expires = services, time.Now().Add(24*time.Hour)
		} else {
			l.retry = time.Now().Add(time.Minute)
		}
		return nil, err
	})
	l.mu.RLock()
	defer l.mu.RUnlock()
	if err != nil && l.services == nil {
		return nil, providerError(err)
	}
	return registryEndpoints(l.services, domain), nil
}

func registryEndpoints(services map[string][]string, domain string) []string {
	for {
		if endpoints := services[domain]; len(endpoints) != 0 {
			return endpoints
		}
		_, parent, ok := strings.Cut(domain, ".")
		if !ok {
			return nil
		}
		domain = parent
	}
}

func (l *rdapLookup) fetchBootstrap(ctx context.Context) (map[string][]string, error) {
	// Leave time for the registration server on the initial lookup.
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, l.bootstrap, nil)
	if err != nil {
		return nil, err
	}
	resp, err := l.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("IANA bootstrap HTTP %d", resp.StatusCode)
	}
	var doc struct{ Services [][2][]string }
	if err := readLimitedJSON(resp.Body, 1<<20, &doc); err != nil {
		return nil, err
	}
	result := make(map[string][]string)
	for _, entry := range doc.Services {
		var endpoints []string
		for _, raw := range entry[1] {
			u, err := url.Parse(raw)
			if err == nil && registryURL(u) && u.RawQuery == "" && u.Fragment == "" {
				endpoints = append(endpoints, u.String())
			}
		}
		for _, tld := range entry[0] {
			key := strings.ToLower(strings.TrimSuffix(tld, "."))
			if _, ok := normalizeDomain("x."+key, false); ok && len(endpoints) != 0 {
				result[key] = append(result[key], endpoints...)
			}
		}
	}
	if len(result) == 0 {
		return nil, fmt.Errorf("empty IANA bootstrap catalog")
	}
	return result, nil
}

func registryURL(u *url.URL) bool {
	if u.Scheme != "https" || u.User != nil || u.Opaque != "" || (u.Port() != "" && u.Port() != "443") {
		return false
	}
	_, ok := normalizeDomain(u.Hostname(), false)
	return ok && !strings.HasSuffix(strings.ToLower(u.Hostname()), ".local")
}

type rdapEntity struct {
	Roles []string `json:"roles"`
	VCard []any    `json:"vcardArray"`
}

type rdapDocument struct {
	Class       string   `json:"objectClassName"`
	LDHName     string   `json:"ldhName"`
	UnicodeName string   `json:"unicodeName"`
	Status      []string `json:"status"`
	Events      []struct {
		Action string `json:"eventAction"`
		Date   string `json:"eventDate"`
	} `json:"events"`
	Nameservers []struct {
		Name string `json:"ldhName"`
	} `json:"nameservers"`
	Entities []rdapEntity `json:"entities"`
}

func (l *rdapLookup) query(ctx context.Context, service, domain string) outcome {
	endpoint := strings.TrimRight(service, "/") + "/domain/" + url.PathEscape(domain)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return outcome{err: errUpstream}
	}
	req.Header.Set("Accept", "application/rdap+json, application/json")
	resp, err := l.client.Do(req)
	if err != nil {
		return outcome{err: providerError(err)}
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return outcome{err: errNotFound}
	}
	if resp.StatusCode != http.StatusOK {
		return outcome{err: errUpstream}
	}
	var record rdapDocument
	if err := readLimitedJSON(resp.Body, 512<<10, &record); err != nil {
		return outcome{err: providerError(err)}
	}
	name := record.LDHName
	if name == "" {
		name = record.UnicodeName
	}
	if normalized, ok := normalizeDomain(name, false); !ok || normalized != domain || !strings.EqualFold(record.Class, "domain") {
		return outcome{err: errUpstream}
	}
	registry := req.URL.Hostname()
	if resp.Request != nil {
		registry = resp.Request.URL.Hostname()
	}
	result := newRegistration(domain, "rdap", registry)
	for _, status := range record.Status {
		addUnique(&result.Statuses, status)
	}
	for _, server := range record.Nameservers {
		if name, ok := normalizeDomain(server.Name, false); ok {
			addUnique(&result.Nameservers, name)
		}
	}
	for _, entity := range record.Entities {
		if slices.Contains(entity.Roles, "registrar") {
			if name := registrarName(entity.VCard); name != "" {
				result.Registrar = name
				break
			}
		}
	}
	for _, event := range record.Events {
		d, err := time.Parse(time.RFC3339, event.Date)
		if err != nil {
			continue
		}
		date := d.UTC().Format(time.RFC3339)
		switch event.Action {
		case "registration":
			result.RegisteredAt = date
		case "last changed":
			result.UpdatedAt = date
		case "expiration":
			result.ExpiresAt = date
		}
	}
	return outcome{value: result}
}

func registrarName(vcard []any) string {
	if len(vcard) != 2 {
		return ""
	}
	if kind, _ := vcard[0].(string); kind != "vcard" {
		return ""
	}
	fields, _ := vcard[1].([]any)
	var organization string
	for _, field := range fields {
		parts, _ := field.([]any)
		if len(parts) != 4 {
			continue
		}
		value, _ := parts[3].(string)
		value = cleanField(value)
		if key, _ := parts[0].(string); key == "fn" && value != "" {
			return value
		} else if key == "org" {
			organization = value
		}
	}
	return organization
}

func cleanField(value string) string {
	value = strings.Join(strings.Fields(value), " ")
	if len(value) > 255 || strings.ContainsAny(value, "\x00") {
		return ""
	}
	return value
}

func addUnique(dst *[]string, raw string) {
	if value := cleanField(raw); value != "" && len(*dst) < 32 && !slices.Contains(*dst, value) {
		*dst = append(*dst, value)
	}
}
