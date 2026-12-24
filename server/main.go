package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, logger, os.Args[1:]); err != nil {
		logger.Error("toolbox exited", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, logger *slog.Logger, args []string) error {
	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	var geo geoDatabases
	defer geo.install(geoRelease{})
	dial := publicDialer(cfg.upstreamFakeIPs)
	client := upstreamClient(dial)
	if len(args) == 1 && args[0] == "geoip-update" {
		_ = geo.load(cfg.geoDir, time.Now())
		if err := geo.update(ctx, client, geoEndpoint, cfg.geoDir, time.Now()); err != nil {
			return err
		}
		logger.Info("DB-IP databases ready", "month", geo.month())
		return nil
	}
	if len(args) > 0 {
		return errors.New("usage: toolbox [geoip-update]")
	}
	root, err := os.OpenRoot(cfg.webRoot)
	if err != nil {
		return fmt.Errorf("open frontend build %q: %w", cfg.webRoot, err)
	}
	_ = root.Close()
	if err := geo.load(cfg.geoDir, time.Now()); err != nil {
		logger.Warn("local DB-IP databases not ready", "error", err)
	}
	if cfg.geoAuto {
		updateCtx, cancel := context.WithCancel(ctx)
		done := make(chan struct{})
		go func() {
			defer close(done)
			geo.maintain(updateCtx, logger, client, cfg.geoDir)
		}()
		defer func() {
			cancel()
			<-done
		}()
	}
	network := &networkTools{
		geo: &geo,
		rdap: &rdapLookup{
			client: client, bootstrap: rdapBootstrap, whois: whoisLookup{query: func(ctx context.Context, host, query string) (string, error) {
				return queryWhois(ctx, dial, host, query)
			}},
		},
		slots: make(chan struct{}, 24),
	}
	srv := &http.Server{
		Addr: cfg.addr, Handler: siteHandler(cfg, staticSite{directory: cfg.webRoot, verification: cfg.verification, since: time.Now()}, network),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second,
		WriteTimeout: 30 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 32 << 10,
	}
	listener, err := net.Listen("tcp", srv.Addr)
	if err != nil {
		return err
	}
	logger.Info("toolbox listening", "address", listener.Addr(), "web_root", cfg.webRoot)
	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.Serve(listener) }()
	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := srv.Shutdown(shutdownCtx); err != nil {
			_ = srv.Close()
			return err
		}
		if err := <-serveErr; !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	}
}

func siteHandler(cfg config, site staticSite, network *networkTools) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		switch {
		case r.URL.Path == "/healthz", r.URL.Path == "/readyz", r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/"):
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("X-Robots-Tag", "noindex")
			allowed := "GET, HEAD"
			valid := r.Method == http.MethodGet || r.Method == http.MethodHead
			if r.URL.Path == "/api/v1/ip/lookup" || r.URL.Path == "/api/v1/whois" {
				allowed, valid = "POST", r.Method == http.MethodPost
			}
			if !valid {
				w.Header().Set("Allow", allowed)
				writeAPIError(w, &apiError{405, "method_not_allowed", "Method not allowed."})
				return
			}
			switch r.URL.Path {
			case "/healthz":
				writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
			case "/readyz":
				month := network.geo.month()
				ready := month != "" && site.ready()
				status := http.StatusOK
				if !ready {
					status = http.StatusServiceUnavailable
				}
				writeJSON(w, status, struct {
					Ready      bool   `json:"ready"`
					GeoIPMonth string `json:"geoipMonth,omitempty"`
				}{ready, month})
			case "/api/v1/config":
				writeJSON(w, http.StatusOK, cfg.public)
			case "/api/v1/ip/me", "/api/v1/ip/lookup", "/api/v1/whois":
				network.serve(w, r, clientIP(r, cfg.proxies))
			default:
				writeAPIError(w, &apiError{404, "not_found", "API endpoint not found."})
			}
		case cfg.indexNowKey != "" && r.URL.Path == "/"+cfg.indexNowKey+".txt":
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				w.Header().Set("Allow", "GET, HEAD")
				http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
				return
			}
			// IndexNow fetches this file to confirm that the submitted key belongs to the host.
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			w.Header().Set("Cache-Control", "public, max-age=0, must-revalidate")
			w.Header().Set("X-Robots-Tag", "noindex")
			http.ServeContent(w, r, "", time.Time{}, strings.NewReader(cfg.indexNowKey))
		default:
			site.serve(w, r)
		}
	})
}

type dialContext func(context.Context, string, string) (net.Conn, error)

func isFakeIPNetwork(prefix netip.Prefix) bool {
	for _, allowed := range mustPrefixes("198.18.0.0/15", "2001:2::/48") {
		if prefix.Bits() >= allowed.Bits() && allowed.Contains(prefix.Addr()) {
			return true
		}
	}
	return false
}

func publicDialer(fakeIPs []netip.Prefix) dialContext {
	return func(ctx context.Context, network, addr string) (net.Conn, error) {
		return dialPublic(ctx, network, addr, fakeIPs)
	}
}

func dialPublic(ctx context.Context, network, addr string, fakeIPs []netip.Prefix) (net.Conn, error) {
	host, port, err := net.SplitHostPort(addr)
	if err != nil {
		return nil, err
	}
	ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host)
	if err != nil {
		return nil, err
	}
	dialer := net.Dialer{Timeout: 2 * time.Second, KeepAlive: 30 * time.Second}
	var lastErr error
	// Dial the inspected IP, not the hostname a second time, to keep the check effective.
	for _, ip := range ips {
		if !isPublicIP(ip) && !inPrefixes(ip.Unmap(), fakeIPs) {
			continue
		}
		conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(ip.Unmap().String(), port))
		if err == nil {
			return conn, nil
		}
		lastErr = err
	}
	if lastErr != nil {
		return nil, lastErr
	}
	return nil, errors.New("upstream has no public IP address")
}

func upstreamClient(dial dialContext) *http.Client {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.Proxy = nil
	transport.DialContext = dial
	transport.ResponseHeaderTimeout = 5 * time.Second
	transport.MaxResponseHeaderBytes = 64 << 10
	transport.MaxIdleConnsPerHost = 8
	return &http.Client{
		Transport: transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 4 || !registryURL(req.URL) {
				return errors.New("invalid upstream redirect")
			}
			if via[0].URL.Hostname() == "download.db-ip.com" || via[0].URL.Hostname() == "data.iana.org" {
				if !strings.EqualFold(via[0].URL.Hostname(), req.URL.Hostname()) {
					return errors.New("bootstrap and database redirects must stay on the vendor host")
				}
			}
			return nil
		},
	}
}
