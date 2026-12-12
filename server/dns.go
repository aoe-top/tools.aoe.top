package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"time"

	"golang.org/x/net/dns/dnsmessage"
)

type dnsLookup struct {
	client   *http.Client
	endpoint string
}

type dnsRecord struct {
	Name  string `json:"name"`
	Type  string `json:"type"`
	TTL   uint32 `json:"ttl"`
	Value string `json:"value"`
}

type dnsResult struct {
	Domain  string      `json:"domain"`
	Type    string      `json:"type"`
	Records []dnsRecord `json:"records"`
}

var dnsTypes = map[string]dnsmessage.Type{
	"A": dnsmessage.TypeA, "AAAA": dnsmessage.TypeAAAA, "CNAME": dnsmessage.TypeCNAME,
	"MX": dnsmessage.TypeMX, "TXT": dnsmessage.TypeTXT, "NS": dnsmessage.TypeNS,
	"PTR": dnsmessage.TypePTR, "SOA": dnsmessage.TypeSOA, "SRV": dnsmessage.TypeSRV, "CAA": 257,
}

func (n *networkTools) serveDNS(ctx context.Context, q url.Values) outcome {
	label := strings.ToUpper(strings.TrimSpace(q.Get("type")))
	if label == "" {
		label = "A"
	}
	if _, supported := dnsTypes[label]; !supported {
		return outcome{err: errBadType}
	}
	domain, ok := normalizeDomain(q.Get("domain"), true)
	if label == "PTR" {
		if ip, valid := parseIP(q.Get("domain")); valid {
			if !isPublicIP(ip) {
				return outcome{err: errPrivateIP}
			}
			domain, ok = reverseName(ip), true
		}
	}
	if !ok {
		return outcome{err: errBadDomain}
	}
	return n.lookup(ctx, "dns:"+label+":"+domain, func(ctx context.Context) (outcome, time.Duration) {
		return n.dns.query(ctx, domain, label)
	})
}

func reverseName(ip netip.Addr) string {
	if ip.Is4() {
		raw := ip.As4()
		return fmt.Sprintf("%d.%d.%d.%d.in-addr.arpa", raw[3], raw[2], raw[1], raw[0])
	}
	const hex = "0123456789abcdef"
	var out strings.Builder
	raw := ip.As16()
	for i := len(raw) - 1; i >= 0; i-- {
		out.WriteByte(hex[raw[i]&0x0f])
		out.WriteByte('.')
		out.WriteByte(hex[raw[i]>>4])
		out.WriteByte('.')
	}
	out.WriteString("ip6.arpa")
	return out.String()
}

func (d dnsLookup) query(ctx context.Context, domain, label string) (outcome, time.Duration) {
	name, err := dnsmessage.NewName(domain + ".")
	if err != nil {
		return outcome{err: errBadDomain}, 0
	}
	question := dnsmessage.Question{Name: name, Type: dnsTypes[label], Class: dnsmessage.ClassINET}
	query := dnsmessage.Message{Header: dnsmessage.Header{RecursionDesired: true}, Questions: []dnsmessage.Question{question}}
	packet, err := query.Pack()
	if err != nil {
		return outcome{err: errBadDomain}, 0
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, d.endpoint, bytes.NewReader(packet))
	if err != nil {
		return outcome{err: errUpstream}, 0
	}
	req.Header.Set("Content-Type", "application/dns-message")
	req.Header.Set("Accept", "application/dns-message")
	resp, err := d.client.Do(req)
	if err != nil {
		return outcome{err: providerError(err)}, 0
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || !strings.EqualFold(resp.Header.Get("Content-Type"), "application/dns-message") {
		return outcome{err: errUpstream}, 0
	}
	packet, err = io.ReadAll(io.LimitReader(resp.Body, 65536))
	if err != nil {
		return outcome{err: providerError(err)}, 0
	}
	var reply dnsmessage.Message
	if len(packet) >= 65536 || reply.Unpack(packet) != nil || !reply.Response || reply.Truncated || reply.ID != query.ID ||
		len(reply.Questions) != 1 || reply.Questions[0] != question {
		return outcome{err: errUpstream}, 0
	}
	if reply.RCode != dnsmessage.RCodeSuccess && reply.RCode != dnsmessage.RCodeNameError {
		return outcome{err: errUpstream}, 0
	}
	result := dnsResult{Domain: domain, Type: label, Records: make([]dnsRecord, 0)}
	if reply.RCode == dnsmessage.RCodeNameError || len(reply.Answers) == 0 {
		return outcome{value: result}, negativeDNSTTL(reply.Authorities)
	}
	ttl := 5 * time.Minute
	for _, record := range reply.Answers {
		ttl = min(ttl, time.Duration(record.Header.TTL)*time.Second)
		if record.Header.Class != dnsmessage.ClassINET || (record.Header.Type != question.Type && record.Header.Type != dnsmessage.TypeCNAME) {
			continue
		}
		kind, value := dnsValue(record.Body)
		if kind == "" {
			continue
		}
		result.Records = append(result.Records, dnsRecord{trimDNSName(record.Header.Name), kind, record.Header.TTL, value})
	}
	return outcome{value: result}, ttl
}

func negativeDNSTTL(authorities []dnsmessage.Resource) time.Duration {
	for _, record := range authorities {
		if soa, ok := record.Body.(*dnsmessage.SOAResource); ok {
			return min(time.Minute, time.Duration(min(record.Header.TTL, soa.MinTTL))*time.Second)
		}
	}
	return 0
}

func trimDNSName(name dnsmessage.Name) string { return strings.TrimSuffix(name.String(), ".") }

func dnsValue(resource dnsmessage.ResourceBody) (string, string) {
	switch rr := resource.(type) {
	case *dnsmessage.AResource:
		return "A", netip.AddrFrom4(rr.A).String()
	case *dnsmessage.AAAAResource:
		return "AAAA", netip.AddrFrom16(rr.AAAA).String()
	case *dnsmessage.CNAMEResource:
		return "CNAME", trimDNSName(rr.CNAME)
	case *dnsmessage.MXResource:
		return "MX", fmt.Sprintf("%d %s", rr.Pref, rr.MX)
	case *dnsmessage.TXTResource:
		return "TXT", strings.Join(rr.TXT, "")
	case *dnsmessage.NSResource:
		return "NS", trimDNSName(rr.NS)
	case *dnsmessage.PTRResource:
		return "PTR", trimDNSName(rr.PTR)
	case *dnsmessage.SOAResource:
		return "SOA", fmt.Sprintf("%s %s %d %d %d %d %d", rr.NS, rr.MBox, rr.Serial, rr.Refresh, rr.Retry, rr.Expire, rr.MinTTL)
	case *dnsmessage.SRVResource:
		return "SRV", fmt.Sprintf("%d %d %d %s", rr.Priority, rr.Weight, rr.Port, rr.Target)
	case *dnsmessage.UnknownResource:
		if rr.Type == dnsTypes["CAA"] && len(rr.Data) >= 3 && rr.Data[1] > 0 && int(rr.Data[1])+2 <= len(rr.Data) {
			end := int(rr.Data[1]) + 2
			return "CAA", fmt.Sprintf("%d %s %s", rr.Data[0], rr.Data[2:end], strconv.Quote(string(rr.Data[end:])))
		}
	}
	return "", ""
}
