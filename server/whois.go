package main

import (
	"context"
	"fmt"
	"io"
	"net"
	"regexp"
	"strings"
	"time"
)

const ianaWhois = "whois.iana.org"

type whoisLookup struct {
	query func(context.Context, string, string) (string, error)
}

func (l whoisLookup) domain(ctx context.Context, domain, tld string) (outcome, time.Duration) {
	iana, err := l.query(ctx, ianaWhois, tld)
	if err != nil {
		return outcome{err: providerError(err)}, 0
	}
	var registry string
	for _, line := range strings.Split(iana, "\n") {
		key, value, _ := strings.Cut(line, ":")
		if strings.EqualFold(strings.TrimSpace(key), "whois") {
			if host, ok := normalizeDomain(value, false); ok && !strings.HasSuffix(host, ".local") {
				registry = host
				break
			}
		}
	}
	if registry == "" || registry == ianaWhois {
		return outcome{err: errNoRegistry}, 15 * time.Minute
	}
	query := domain
	if registry == "whois.jprs.jp" {
		query += "/e"
	}
	record, err := l.query(ctx, registry, query)
	if err != nil {
		return outcome{err: providerError(err)}, 0
	}
	result, found := parseWhois(record, domain, registry)
	if !found {
		if whoisMissing.MatchString(record) {
			return outcome{err: errNotFound}, time.Minute
		}
		return outcome{err: errUpstream}, 0
	}
	return outcome{value: result}, 10 * time.Minute
}

func queryWhois(ctx context.Context, dial dialContext, host, query string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	conn, err := dial(ctx, "tcp", net.JoinHostPort(host, "43"))
	if err != nil {
		return "", err
	}
	defer conn.Close()
	deadline, _ := ctx.Deadline()
	if err := conn.SetDeadline(deadline); err != nil {
		return "", err
	}
	stop := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stop()
	if _, err := io.WriteString(conn, query+"\r\n"); err != nil {
		return "", err
	}
	const limit = 96 << 10
	data, err := io.ReadAll(io.LimitReader(conn, limit+1))
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err != nil {
		return "", err
	}
	if len(data) > limit {
		return "", fmt.Errorf("WHOIS response exceeds %d bytes", limit)
	}
	return string(data), nil
}

var whoisMissing = regexp.MustCompile(`(?im)^\s*%?\s*(?:no match(?: for)?\b|no data found\b|not found\b|domain not found\b|no entries found\b|no object found\b|no information found\b|no such domain\b|status:\s*(?:available|free)\b)`)
var whoisBracket = regexp.MustCompile(`^(?:[a-z]\.\s*)?\[([^\]]+)\]\s*(.*)$`)

func parseWhois(raw, domain, registry string) (registrationResult, bool) {
	result := newRegistration(domain, "whois", registry)
	var section string
	found := false
	for _, line := range strings.Split(raw, "\n") {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "%") || strings.HasPrefix(trimmed, ">>>") {
			section = ""
			continue
		}
		if bracket := whoisBracket.FindStringSubmatch(trimmed); bracket != nil {
			trimmed = bracket[1] + ": " + bracket[2]
		}
		key, value, hasKey := strings.Cut(trimmed, ":")
		key, value = strings.ToLower(strings.TrimSpace(key)), strings.TrimSpace(value)
		if !hasKey || (section == "nameservers" || section == "name servers") && strings.Contains(key, " ") {
			key, value = section, trimmed
		} else if value == "" {
			section = key
			continue
		}
		switch key {
		case "domain", "domain name":
			if name, ok := normalizeDomain(value, false); ok && name == domain {
				found = true
			}
		case "registrar", "sponsoring registrar", "registrar name":
			if result.Registrar == "" {
				result.Registrar = cleanField(value)
			}
		case "state", "status", "domain status", "registration status":
			status, date, hasDate := strings.Cut(value, " (")
			status, _, _ = strings.Cut(status, " https://")
			addUnique(&result.Statuses, status)
			if key == "state" && hasDate && result.ExpiresAt == "" {
				result.ExpiresAt = whoisDate(strings.TrimSuffix(date, ")"), registry)
			}
		case "name server", "name servers", "nameserver", "nameservers", "nserver", "nserver name":
			if fields := strings.Fields(value); len(fields) > 0 {
				if name, ok := normalizeDomain(fields[0], false); ok {
					addUnique(&result.Nameservers, name)
				}
			}
		case "creation date", "created", "created on", "registered", "registered on", "registered date", "registration time", "registration date":
			if date := whoisDate(value, registry); date != "" {
				result.RegisteredAt = date
			}
		case "updated date", "updated", "last updated", "last update", "changed", "last modified":
			if date := whoisDate(value, registry); date != "" {
				result.UpdatedAt = date
			}
		case "registry expiry date", "registrar registration expiration date", "expiration date", "expires", "expiry date", "expire", "expiration time", "paid-till":
			if date := whoisDate(value, registry); date != "" {
				result.ExpiresAt = date
			}
		}
	}
	return result, found
}

func whoisDate(value, registry string) string {
	value = strings.TrimSpace(value)
	if date, err := time.Parse(time.RFC3339, value); err == nil {
		return date.UTC().Format(time.RFC3339)
	}
	if registry == "whois.cnnic.cn" {
		if date, err := time.ParseInLocation("2006-01-02 15:04:05", value, time.FixedZone("CST", 8*3600)); err == nil {
			return date.UTC().Format(time.RFC3339)
		}
	}
	if value, ok := strings.CutSuffix(value, " (JST)"); ok {
		if date, err := time.ParseInLocation("2006/01/02 15:04:05", value, time.FixedZone("JST", 9*3600)); err == nil {
			return date.UTC().Format(time.RFC3339)
		}
	}
	for _, layout := range []string{"2006-01-02", "2006/01/02", "02-Jan-2006", "02.01.2006"} {
		if date, err := time.Parse(layout, value); err == nil {
			return date.Format(time.DateOnly)
		}
	}
	return ""
}
