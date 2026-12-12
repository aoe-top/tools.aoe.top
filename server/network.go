package main

import (
	"container/list"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"golang.org/x/net/idna"
	"golang.org/x/sync/singleflight"
)

type apiError struct {
	status  int
	Code    string `json:"code"`
	Message string `json:"message"`
}

var (
	errBadIP        = &apiError{400, "invalid_ip", "Enter a valid IPv4 or IPv6 address."}
	errBadDomain    = &apiError{400, "invalid_domain", "Enter a valid public domain name."}
	errBadType      = &apiError{400, "invalid_record_type", "Unsupported DNS record type."}
	errRateLimit    = &apiError{429, "rate_limited", "Too many requests. Try again shortly."}
	errUpstream     = &apiError{502, "upstream_unavailable", "The lookup provider is temporarily unavailable."}
	errTimeout      = &apiError{504, "lookup_timeout", "The lookup timed out. Try again shortly."}
	errBusy         = &apiError{503, "lookup_busy", "The lookup service is busy. Try again shortly."}
	errNotFound     = &apiError{404, "not_found", "No registration record was found for this domain."}
	errNoRegistry   = &apiError{422, "unsupported_tld", "No public registration service is available for this domain suffix."}
	errPrivateIP    = &apiError{400, "non_public_ip", "Reverse DNS lookup requires a public IP address."}
	errUnknownPeer  = &apiError{400, "client_ip_unavailable", "No client IP address could be determined."}
	errGeoNotReady  = &apiError{503, "geoip_unavailable", "The local IP database is temporarily unavailable."}
	errQuery        = &apiError{400, "invalid_query", "Invalid lookup parameters."}
	errJSON         = &apiError{400, "invalid_json", "Send a JSON object with the expected lookup field."}
	errBodyTooLarge = &apiError{413, "request_too_large", "The lookup body is too large."}
	errContentType  = &apiError{415, "unsupported_media_type", "Send application/json."}
)

type outcome struct {
	value any
	err   *apiError
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func writeAPIError(w http.ResponseWriter, problem *apiError) {
	if problem == errBusy {
		w.Header().Set("Retry-After", "2")
	}
	writeJSON(w, problem.status, struct {
		Error *apiError `json:"error"`
	}{problem})
}

func parseIP(raw string) (netip.Addr, bool) {
	ip, err := netip.ParseAddr(strings.TrimSpace(raw))
	return ip.Unmap(), err == nil && ip.Zone() == ""
}

func clientIP(r *http.Request, trusted []netip.Prefix) netip.Addr {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	peer, ok := parseIP(host)
	if !ok {
		return netip.Addr{}
	}
	if !inPrefixes(peer, trusted) {
		return peer
	}
	forwarded := r.Header.Values("X-Forwarded-For")
	for i := len(forwarded) - 1; i >= 0; i-- {
		entries := strings.Split(forwarded[i], ",")
		for j := len(entries) - 1; j >= 0; j-- {
			ip, ok := parseIP(entries[j])
			if !ok {
				return peer
			}
			if !inPrefixes(ip, trusted) {
				return ip
			}
		}
	}
	return peer
}

func inPrefixes(ip netip.Addr, prefixes []netip.Prefix) bool {
	for _, prefix := range prefixes {
		if prefix.Contains(ip) {
			return true
		}
	}
	return false
}

func mustPrefixes(prefixes ...string) []netip.Prefix {
	result := make([]netip.Prefix, len(prefixes))
	for i, prefix := range prefixes {
		result[i] = netip.MustParsePrefix(prefix)
	}
	return result
}

var nonPublic = mustPrefixes(
	"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24",
	"198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4",
	"2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20",
)
var publicExceptions = mustPrefixes("192.0.0.9/32", "192.0.0.10/32", "2001:1::1/128", "2001:1::2/128", "2001:1::3/128", "2001:3::/32", "2001:4:112::/48", "2001:20::/28", "2001:30::/28")
var globalV6 = netip.MustParsePrefix("2000::/3")

func isPublicIP(ip netip.Addr) bool {
	ip = ip.Unmap()
	return ip.IsGlobalUnicast() && !ip.IsPrivate() && (ip.Is4() || globalV6.Contains(ip)) &&
		(!inPrefixes(ip, nonPublic) || inPrefixes(ip, publicExceptions))
}

func normalizeDomain(raw string, allowUnderscore bool) (string, bool) {
	if len(raw) > 1024 {
		return "", false
	}
	raw = strings.TrimSpace(raw)
	profile := idna.Lookup
	if allowUnderscore {
		profile = idna.New(idna.MapForLookup(), idna.StrictDomainName(false), idna.BidiRule())
	}
	ascii, err := profile.ToASCII(raw)
	if err != nil {
		return "", false
	}
	ascii = strings.ToLower(strings.TrimSuffix(ascii, "."))
	if len(ascii) > 253 || !strings.Contains(ascii, ".") {
		return "", false
	}
	if _, ok := parseIP(ascii); ok {
		return "", false
	}
	labels := strings.Split(ascii, ".")
	for i, label := range labels {
		if len(label) == 0 || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return "", false
		}
		for _, c := range label {
			if c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || (allowUnderscore && c == '_' && i < len(labels)-1) {
				continue
			}
			return "", false
		}
	}
	return ascii, true
}

func queryValues(r *http.Request) (url.Values, bool) {
	if len(r.URL.RawQuery) > 4096 {
		return nil, false
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		return nil, false
	}
	for _, values := range q {
		if len(values) != 1 {
			return nil, false
		}
	}
	return q, true
}

type rateWindow struct {
	count int
	until time.Time
}

type rateLimiter struct {
	mu    sync.Mutex
	peers map[netip.Addr]rateWindow
	sweep time.Time
}

func (l *rateLimiter) allow(ip netip.Addr, now time.Time) (bool, int) {
	if ip.Is6() {
		ip = netip.PrefixFrom(ip, 64).Masked().Addr()
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.peers == nil {
		l.peers = make(map[netip.Addr]rateWindow)
	}
	if !now.Before(l.sweep) {
		for key, entry := range l.peers {
			if !now.Before(entry.until) {
				delete(l.peers, key)
			}
		}
		l.sweep = now.Add(15 * time.Second)
	}
	entry, present := l.peers[ip]
	if !present && len(l.peers) >= 16384 {
		return false, 15
	}
	if !now.Before(entry.until) {
		entry = rateWindow{until: now.Add(time.Minute)}
	}
	if entry.count >= 30 {
		return false, int((entry.until.Sub(now) + time.Second - 1) / time.Second)
	}
	entry.count++
	l.peers[ip] = entry
	return true, 0
}

type cacheEntry struct {
	key   string
	value outcome
	until time.Time
}

type lookupCache struct {
	mu    sync.Mutex
	items map[string]*list.Element
	lru   list.List
}

func (c *lookupCache) get(key string, now time.Time) (outcome, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if elem := c.items[key]; elem != nil {
		entry := elem.Value.(cacheEntry)
		if now.Before(entry.until) {
			c.lru.MoveToFront(elem)
			return entry.value, true
		}
		delete(c.items, key)
		c.lru.Remove(elem)
	}
	return outcome{}, false
}

func (c *lookupCache) put(key string, value outcome, until time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.items == nil {
		c.items = make(map[string]*list.Element)
	}
	entry := cacheEntry{key: key, value: value, until: until}
	if elem := c.items[key]; elem != nil {
		elem.Value = entry
		c.lru.MoveToFront(elem)
		return
	}
	if len(c.items) >= 1024 {
		oldest := c.lru.Back()
		delete(c.items, oldest.Value.(cacheEntry).key)
		c.lru.Remove(oldest)
	}
	c.items[key] = c.lru.PushFront(entry)
}

type networkTools struct {
	dns     dnsLookup
	rdap    *rdapLookup
	geo     *geoDatabases
	rate    rateLimiter
	cache   lookupCache
	flights singleflight.Group
	slots   chan struct{}
}

func (n *networkTools) lookup(ctx context.Context, key string, fetch func(context.Context) (outcome, time.Duration)) outcome {
	if cached, ok := n.cache.get(key, time.Now()); ok {
		return cached
	}
	// Bound active and queued work even when callers cancel their requests.
	select {
	case n.slots <- struct{}{}:
	default:
		return outcome{err: errBusy}
	}
	defer func() { <-n.slots }()
	value, _, _ := n.flights.Do(key, func() (any, error) {
		if cached, ok := n.cache.get(key, time.Now()); ok {
			return cached, nil
		}
		upstreamCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 7*time.Second)
		defer cancel()
		value, ttl := fetch(upstreamCtx)
		if ttl > 0 {
			n.cache.put(key, value, time.Now().Add(ttl))
		}
		return value, nil
	})
	return value.(outcome)
}

func (n *networkTools) serve(w http.ResponseWriter, r *http.Request, ip netip.Addr) {
	if r.URL.RawQuery != "" {
		writeAPIError(w, errQuery)
		return
	}
	if allowed, retry := n.rate.allow(ip, time.Now()); !allowed {
		w.Header().Set("Retry-After", strconv.Itoa(retry))
		writeAPIError(w, errRateLimit)
		return
	}
	var result outcome
	switch r.URL.Path {
	case "/api/v1/ip/me":
		if !ip.IsValid() {
			writeAPIError(w, errUnknownPeer)
			return
		}
		result = n.geo.lookup(ip)
	case "/api/v1/ip/lookup":
		value, problem := lookupInput(w, r, "ip")
		if problem != nil {
			writeAPIError(w, problem)
			return
		}
		requested, ok := parseIP(value)
		if !ok {
			writeAPIError(w, errBadIP)
			return
		}
		result = n.geo.lookup(requested)
	case "/api/v1/whois":
		value, problem := lookupInput(w, r, "domain")
		if problem != nil {
			writeAPIError(w, problem)
			return
		}
		domain, ok := normalizeDomain(value, false)
		if !ok {
			writeAPIError(w, errBadDomain)
			return
		}
		domain = registrationDomain(domain)
		result = n.lookup(r.Context(), "registration:"+domain, func(ctx context.Context) (outcome, time.Duration) {
			return n.rdap.domain(ctx, domain)
		})
	}
	if result.err != nil {
		writeAPIError(w, result.err)
		return
	}
	writeJSON(w, http.StatusOK, result.value)
}

func lookupInput(w http.ResponseWriter, r *http.Request, field string) (string, *apiError) {
	if kind, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || kind != "application/json" {
		return "", errContentType
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	opening, err := decoder.Token()
	if err != nil || opening != json.Delim('{') {
		return "", bodyError(err)
	}
	key, err := decoder.Token()
	if err != nil || key != field {
		return "", bodyError(err)
	}
	var value *string
	if err := decoder.Decode(&value); err != nil || value == nil {
		return "", bodyError(err)
	}
	closing, err := decoder.Token()
	if err != nil || closing != json.Delim('}') {
		return "", bodyError(err)
	}
	if _, err = decoder.Token(); err != io.EOF {
		return "", bodyError(err)
	}
	return *value, nil
}

func bodyError(err error) *apiError {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return errBodyTooLarge
	}
	return errJSON
}

func providerError(err error) *apiError {
	var netErr net.Error
	if errors.Is(err, context.DeadlineExceeded) || errors.As(err, &netErr) && netErr.Timeout() {
		return errTimeout
	}
	return errUpstream
}

func readLimitedJSON(body io.Reader, limit int64, dst any) error {
	data, err := io.ReadAll(io.LimitReader(body, limit+1))
	if err != nil {
		return err
	}
	if int64(len(data)) > limit {
		return fmt.Errorf("provider response exceeds %d bytes", limit)
	}
	return json.Unmarshal(data, dst)
}
