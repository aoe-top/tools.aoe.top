package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"
)

func TestClientIP(t *testing.T) {
	trusted := mustPrefixes("10.0.0.0/24")
	for _, tc := range []struct{ peer, forwarded, want string }{
		{"9.9.9.9:12345", "8.8.8.8", "9.9.9.9"},
		{"10.0.0.1:12345", "1.1.1.1, 8.8.8.8, 10.0.0.2", "8.8.8.8"},
		{"10.0.0.1:12345", "8.8.8.8, invalid", "10.0.0.1"},
		{"[::ffff:10.0.0.1]:12345", "2606:4700:4700::1111, 10.0.0.2", "2606:4700:4700::1111"},
		{"[fe80::1%en0]:12345", "8.8.8.8", "invalid IP"},
	} {
		r := httptest.NewRequest("GET", "/api/v1/ip/me", nil)
		r.RemoteAddr = tc.peer
		r.Header.Set("X-Forwarded-For", tc.forwarded)
		if got := clientIP(r, trusted).String(); got != tc.want {
			t.Errorf("clientIP(%q, %q) = %q, want %q", tc.peer, tc.forwarded, got, tc.want)
		}
	}
}

func TestRateByIPv6Subnet(t *testing.T) {
	var l rateLimiter
	now := time.Now()
	for i := 1; i <= 30; i++ {
		if ok, _ := l.allow(netip.MustParseAddr(fmt.Sprintf("2001:db8::%x", i)), now); !ok {
			t.Fatal("request denied below limit")
		}
	}
	if ok, retry := l.allow(netip.MustParseAddr("2001:db8::ffff"), now); ok || retry != 60 {
		t.Fatalf("allow=%v retry=%d", ok, retry)
	}
	if ok, _ := l.allow(netip.MustParseAddr("2001:db8:0:1::1"), now); !ok {
		t.Fatal("separate IPv6 /64 was limited")
	}
	if ok, _ := l.allow(netip.MustParseAddr("2001:db8::1"), now.Add(time.Minute)); !ok {
		t.Fatal("expired window still limits client")
	}
}

func TestNormalizeRegistrationDomain(t *testing.T) {
	for _, tc := range []struct{ raw, want string }{
		{" WWW.Example.COM. ", "example.com"}, {"sub.bbc.co.uk", "bbc.co.uk"},
		{"sub.foo.blogspot.com", "blogspot.com"}, {"EXAMPLE\u3002\u4e2d\u56fd", "example.xn--fiqs8s"},
		{"https://example.com/x", ""}, {"127.0.0.1", ""}, {"example.com\r\nfoobar", ""}, {"_ns.example.com", ""},
	} {
		got := ""
		if domain, ok := normalizeDomain(tc.raw, false); ok {
			got = registrationDomain(domain)
		}
		if got != tc.want {
			t.Errorf("domain(%q) = %q, want %q", tc.raw, got, tc.want)
		}
	}
}

type testTransport func(*http.Request) (*http.Response, error)

func (f testTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestRDAPAndWhois(t *testing.T) {
	var bootstrapCalls, whoisCalls int
	l := &rdapLookup{
		bootstrap: rdapBootstrap,
		client: &http.Client{Transport: testTransport(func(r *http.Request) (*http.Response, error) {
			status, body := 200, ""
			switch r.URL.String() {
			case rdapBootstrap:
				bootstrapCalls++
				body = `{"services":[[["com"],["http://legacy.registry.test/","https://127.0.0.1/","https://rdap.registry.test/v1/"]],[["co.com"],["https://specific.registry.test/"]]]}`
			case "https://rdap.registry.test/v1/domain/example.com":
				body = `{"objectClassName":"domain","ldhName":"EXAMPLE.COM","status":["active","active"],"nameservers":[{"ldhName":"NS1.EXAMPLE.NET."}],"events":[{"eventAction":"registration","eventDate":"2020-01-02T04:00:00+02:00"}],"entities":[{"roles":["registrant"],"vcardArray":["vcard",[["fn",{},"text","Private Person"]]]},{"roles":["registrar"],"vcardArray":["vcard",[["fn",{},"text","Approved Registrar"]]]}]}`
			case "https://rdap.registry.test/v1/domain/missing.com":
				status = 404
			case "https://rdap.registry.test/v1/domain/invalid.com":
				body = `{"objectClassName":"domain","ldhName":"wrong.com"}`
			case "https://specific.registry.test/domain/example.co.com":
				body = `{"objectClassName":"domain","ldhName":"example.co.com","entities":[{"roles":["registrar"],"vcardArray":[["not vcard"],[]]}]}`
			default:
				t.Fatalf("unexpected RDAP target %s", r.URL)
			}
			return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
		})},
		whois: whoisLookup{query: func(_ context.Context, host, query string) (string, error) {
			whoisCalls++
			switch host + ":" + query {
			case "whois.iana.org:cn":
				return "whois: whois.cnnic.cn\n", nil
			case "whois.cnnic.cn:example.cn":
				return "Domain Name: example.cn\nSponsoring Registrar: Test Registrar\nRegistration Time: 2001-01-01 12:00:00\nRegistrant Contact Email: private@example.cn\nName Server: ns1.example.net\n", nil
			default:
				t.Fatalf("unexpected WHOIS target %s %s", host, query)
				return "", nil
			}
		}},
	}
	val, ttl := l.domain(t.Context(), "example.com")
	if got, ok := val.value.(registrationResult); !ok || got.Registrar != "Approved Registrar" || got.RegisteredAt != "2020-01-02T02:00:00Z" || len(got.Statuses) != 1 || strings.Join(got.Nameservers, ",") != "ns1.example.net" || ttl <= 0 {
		t.Fatalf("RDAP got %+v, error %+v, TTL %s", val.value, val.err, ttl)
	}
	if got, _ := l.domain(t.Context(), "missing.com"); got.err != errNotFound {
		t.Fatalf("missing registration problem = %+v", got.err)
	}
	if got, _ := l.domain(t.Context(), "invalid.com"); got.err != errUpstream {
		t.Fatalf("mismatched record problem = %+v", got.err)
	}
	if got, _ := l.domain(t.Context(), "example.co.com"); got.err != nil || got.value.(registrationResult).Registry != "specific.registry.test" {
		t.Fatalf("longest matching bootstrap suffix: %+v", got)
	}
	val, _ = l.domain(t.Context(), "example.cn")
	if got, ok := val.value.(registrationResult); !ok || got.Source != "whois" || got.Registrar != "Test Registrar" || got.RegisteredAt != "2001-01-01T04:00:00Z" || len(got.Nameservers) != 1 {
		t.Fatalf("WHOIS got %+v, error %+v", val.value, val.err)
	}
	if bootstrapCalls != 1 || whoisCalls != 2 {
		t.Fatalf("bootstrap requests=%d, WHOIS requests=%d", bootstrapCalls, whoisCalls)
	}
}

func TestPublicDialRejectsInternalIPs(t *testing.T) {
	for _, host := range []string{"127.0.0.1", "10.1.2.3", "169.254.169.254", "198.18.0.1", "::1", "fc00::1"} {
		if conn, err := publicDialer(nil)(t.Context(), "tcp", "["+host+"]:443"); conn != nil || err == nil || !strings.Contains(err.Error(), "no public IP") {
			if conn != nil {
				_ = conn.Close()
			}
			t.Errorf("dialInternal(%s) = %v, %v", host, conn, err)
		}
	}
}
