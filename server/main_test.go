package main

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fixtureFile(t *testing.T, dir, name, body string) {
	t.Helper()
	file := filepath.Join(dir, name)
	if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func testSite(t *testing.T) staticSite {
	t.Helper()
	dir := t.TempDir()
	for name, content := range map[string]string{
		"zh/index.html":            `<html lang="zh"><title>Toolbox</title></html>`,
		"en/index.html":            `<html lang="en"></html>`,
		"jp/404.html":              `<h1>jp 404</h1>`,
		"en/404/index.html":        `<h1>en 404</h1>`,
		"zh/tools/hash.html":       `<title>Hash</title><link rel="canonical" href="https://tools.aoe.top/zh/tools/hash">`,
		"zh/tools/hash.data":       "rr single fetch data",
		"sitemap.xml":              "<sitemapindex/>",
		"assets/entry-abcdefgh.js": "console.log('toolbox');",
	} {
		fixtureFile(t, dir, name, content)
	}
	outside := t.TempDir()
	fixtureFile(t, outside, "secret.txt", "secret")
	if err := os.Symlink(filepath.Join(outside, "secret.txt"), filepath.Join(dir, "escape.txt")); err != nil {
		t.Fatal(err)
	}
	return staticSite{dir}
}

func TestStaticSite(t *testing.T) {
	s := testSite(t)
	for _, tc := range []struct {
		name, method, path, language, cookie string
		status                               int
		header, value, body                  string
	}{
		{"accept language", "GET", "/?q=hash", "sv, ja-JP;q=.8, en;q=.5", "xx", 302, "Location", "/jp?q=hash", ""},
		{"cookie priority", "GET", "/", "fr-FR", "zh", 302, "Location", "/zh", ""},
		{"fallback", "GET", "/", "sv,ja;q=0", "", 302, "Location", "/en", ""},
		{"search noindex", "GET", "/zh/?q=JSON", "", "", 200, "X-Robots-Tag", "noindex", "<title>Toolbox</title>"},
		{"deep link noindex", "GET", "/zh/tools/hash?q=JSON", "", "", 200, "X-Robots-Tag", "noindex", "<title>Hash</title>"},
		{"page", "GET", "/zh/tools/hash", "", "", 200, "Content-Language", "zh", `rel="canonical"`},
		{"data", "GET", "/zh/tools/hash.data?_routes=routes%2Fpage", "", "", 200, "Content-Type", "text/x-script", "rr single fetch data"},
		{"legacy", "GET", "/tools/md5?x=1", "", "", 301, "Location", "/zh/tools/hash?x=1", ""},
		{"sitemap", "GET", "/sitemap.xml", "", "", 200, "Content-Type", "application/xml", "<sitemapindex/>"},
		{"assets", "GET", "/assets/entry-abcdefgh.js", "", "", 200, "Cache-Control", "public, max-age=31536000, immutable", "console.log"},
		{"missing localized", "GET", "/jp/tools/nonexistent", "", "", 404, "Content-Language", "ja", "jp 404"},
		{"404 explicit", "GET", "/jp/404", "", "", 404, "X-Robots-Tag", "noindex", "jp 404"},
		{"missing base", "GET", "/bogus", "", "", 404, "Content-Language", "en", "en 404"},
		{"no raw html", "GET", "/zh/tools/hash.html", "", "", 404, "X-Robots-Tag", "noindex", ""},
		{"encoded separator", "GET", "/zh/tools%2Fhash", "", "", 404, "X-Robots-Tag", "noindex", ""},
		{"outside symlink", "GET", "/escape.txt", "", "", 404, "X-Robots-Tag", "noindex", ""},
		{"404 head", "HEAD", "/jp/nope", "", "", 404, "Content-Language", "ja", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, nil)
			r.Header.Set("Accept-Language", tc.language)
			if tc.cookie != "" {
				r.AddCookie(&http.Cookie{Name: "lang", Value: tc.cookie})
			}
			w := httptest.NewRecorder()
			s.serve(w, r)
			if w.Code != tc.status || w.Header().Get(tc.header) != tc.value || !strings.Contains(w.Body.String(), tc.body) {
				t.Fatalf("got status %d, %s=%q, body=%q", w.Code, tc.header, w.Header().Get(tc.header), w.Body.String())
			}
			if tc.method == "HEAD" && w.Body.Len() != 0 {
				t.Fatalf("HEAD returned body %q", w.Body.String())
			}
		})
	}
}

func TestAPIContract(t *testing.T) {
	cfg := config{public: publicConfig{AnalyticsID: "G-TEST", AdSlots: adSlots{Side: "123"}, ICP: "ICP"}}
	h := siteHandler(cfg, testSite(t), &networkTools{geo: new(geoDatabases)})
	for _, tc := range []struct {
		name, method, path, body, mime string
		status                         int
		value                          string
	}{
		{"health", "GET", "/healthz", "", "", 200, `"ok":true`},
		{"unready", "GET", "/readyz", "", "", 503, `"ready":false`},
		{"config", "GET", "/api/v1/config", "", "", 200, `"googleAnalyticsId":"G-TEST","googleAdsenseId":"","adSlots":{"top":"","feed":"","side":"123","bottom":""},"icp":"ICP"`},
		{"me", "GET", "/api/v1/ip/me", "", "", 200, `"ip":"127.0.0.1","version":4,"scope":"loopback"`},
		{"ip", "POST", "/api/v1/ip/lookup", `{"ip":"2001:db8::1"}`, "application/json; charset=utf-8", 200, `"ip":"2001:db8::1","version":6,"scope":"documentation"`},
		{"public unavailable", "POST", "/api/v1/ip/lookup", `{"ip":"8.8.8.8"}`, "application/json", 503, `"code":"geoip_unavailable"`},
		{"invalid ip", "POST", "/api/v1/ip/lookup", `{"ip":"bad"}`, "application/json", 400, `"code":"invalid_ip"`},
		{"null input", "POST", "/api/v1/ip/lookup", `{"ip":null}`, "application/json", 400, `"code":"invalid_json"`},
		{"duplicate input", "POST", "/api/v1/ip/lookup", `{"ip":"127.0.0.1","ip":"bad"}`, "application/json", 400, `"code":"invalid_json"`},
		{"trailing input", "POST", "/api/v1/ip/lookup", `{"ip":"127.0.0.1"} {}`, "application/json", 400, `"code":"invalid_json"`},
		{"too large", "POST", "/api/v1/ip/lookup", `{"ip":"` + strings.Repeat("x", 4096) + `"}`, "application/json", 413, `"code":"request_too_large"`},
		{"wrong mime", "POST", "/api/v1/ip/lookup", `{}`, "text/plain", 415, `"code":"unsupported_media_type"`},
		{"no query string", "POST", "/api/v1/whois?domain=example.com", `{}`, "application/json", 400, `"code":"invalid_query"`},
		{"only POST", "GET", "/api/v1/whois", ``, "", 405, `"code":"method_not_allowed"`},
		{"no DNS", "GET", "/api/v1/dns", ``, "", 404, `"code":"not_found"`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
			r.RemoteAddr = "127.0.0.1:55555"
			r.Header.Set("Content-Type", tc.mime)
			r.Header.Set("X-Forwarded-For", "8.8.8.8")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.value) || w.Header().Get("Cache-Control") != "no-store" || !json.Valid(w.Body.Bytes()) {
				t.Fatalf("got status %d with body %s and headers %v", w.Code, w.Body, w.Header())
			}
			if tc.status == 405 && w.Header().Get("Allow") != "POST" {
				t.Fatalf("Allow: %q", w.Header().Get("Allow"))
			}
		})
	}
}

func TestAPIRateLimit(t *testing.T) {
	h := siteHandler(config{}, staticSite{}, &networkTools{geo: new(geoDatabases)})
	for i := range 31 {
		r := httptest.NewRequest(http.MethodGet, "/api/v1/ip/me", nil)
		r.RemoteAddr = "127.0.0.1:12345"
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if i < 30 && w.Code != 200 || i == 30 && (w.Code != 429 || w.Header().Get("Retry-After") == "") {
			t.Fatalf("request %d: HTTP %d %s", i+1, w.Code, w.Body)
		}
	}
}

func TestPrecompressedStaticSite(t *testing.T) {
	s := testSite(t)
	for _, name := range []string{"zh/index.html", "jp/404.html", "sitemap.xml", "assets/entry-abcdefgh.js"} {
		file := filepath.Join(s.directory, name)
		body, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		var zipped bytes.Buffer
		zw := gzip.NewWriter(&zipped)
		if _, err := zw.Write(body); err != nil {
			t.Fatal(err)
		}
		if err := zw.Close(); err != nil {
			t.Fatal(err)
		}
		fixtureFile(t, s.directory, name+".gz", zipped.String())
	}
	for _, tc := range []struct {
		name, method, path, accept, rangeHeader, mime string
		status                                        int
		gzip                                          bool
		body                                          string
	}{
		{"html encoded", "GET", "/zh?q=JSON", "gzip, br", "", "text/html", 200, true, "<title>Toolbox</title>"},
		{"gzip case insensitive", "HEAD", "/zh", "GZip;q=0.4", "", "text/html", 200, true, ""},
		{"html unencoded", "GET", "/zh", "br", "", "text/html", 200, false, "<title>Toolbox</title>"},
		{"gzip declined", "GET", "/zh", "*;q=0.5, gzip;q=0", "", "text/html", 200, false, "<title>Toolbox</title>"},
		{"gzip wildcard", "GET", "/sitemap.xml", "*;q=0.5", "", "application/xml", 200, true, "<sitemapindex/>"},
		{"js encoded", "GET", "/assets/entry-abcdefgh.js", "gzip", "", "text/javascript", 200, true, "console.log"},
		{"range unencoded", "GET", "/assets/entry-abcdefgh.js", "gzip", "bytes=0-6", "text/javascript", 206, false, "console"},
		{"missing gzip sibling", "GET", "/zh/tools/hash", "gzip", "", "text/html", 200, false, "<title>Hash</title>"},
		{"localized 404", "GET", "/jp/missing", "gzip", "", "text/html", 404, true, "jp 404"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, nil)
			r.Header.Set("Accept-Encoding", tc.accept)
			r.Header.Set("Range", tc.rangeHeader)
			w := httptest.NewRecorder()
			s.serve(w, r)
			if w.Code != tc.status || !strings.HasPrefix(w.Header().Get("Content-Type"), tc.mime) ||
				w.Header().Get("Vary") != "Accept-Encoding" || (w.Header().Get("Content-Encoding") == "gzip") != tc.gzip {
				t.Fatalf("status=%d headers=%v", w.Code, w.Header())
			}
			if tc.method == "HEAD" && (w.Body.Len() != 0 || w.Header().Get("Content-Length") == "") {
				t.Fatalf("invalid HEAD, body=%q headers=%v", w.Body, w.Header())
			}
			var body io.Reader = w.Body
			if tc.gzip && tc.method == "GET" {
				reader, err := gzip.NewReader(body)
				if err != nil {
					t.Fatal(err)
				}
				defer reader.Close()
				body = reader
			}
			got, err := io.ReadAll(body)
			if err != nil || !strings.Contains(string(got), tc.body) {
				t.Fatalf("body=%q, error=%v", got, err)
			}
		})
	}
}

func TestStaticSiteAfterBuildDirectoryReplacement(t *testing.T) {
	base := t.TempDir()
	s := staticSite{filepath.Join(base, "build")}
	fixtureFile(t, s.directory, "en/index.html", "old build")
	if err := os.Rename(s.directory, filepath.Join(base, "old")); err != nil {
		t.Fatal(err)
	}
	fixtureFile(t, s.directory, "en/index.html", "new build")
	w := httptest.NewRecorder()
	s.serve(w, httptest.NewRequest("GET", "/en", nil))
	if w.Code != 200 || w.Body.String() != "new build" || !s.ready() {
		t.Fatalf("status=%d body=%q ready=%v", w.Code, w.Body, s.ready())
	}
}
