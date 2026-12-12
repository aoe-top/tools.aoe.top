package main

import (
	"cmp"
	"fmt"
	"net/netip"
	"os"
	"strconv"
	"strings"
)

type adSlots struct {
	Top    string `json:"top"`
	Feed   string `json:"feed"`
	Side   string `json:"side"`
	Bottom string `json:"bottom"`
}

type publicConfig struct {
	AnalyticsID string  `json:"googleAnalyticsId"`
	AdsenseID   string  `json:"googleAdsenseId"`
	AdSlots     adSlots `json:"adSlots"`
	ICP         string  `json:"icp"`
}

type config struct {
	addr            string
	webRoot         string
	geoDir          string
	geoAuto         bool
	proxies         []netip.Prefix
	upstreamFakeIPs []netip.Prefix
	public          publicConfig
}

func loadConfig() (config, error) {
	env := func(key string) string { return strings.TrimSpace(os.Getenv(key)) }
	port := cmp.Or(env("PORT"), "8080")
	if n, err := strconv.ParseUint(port, 10, 16); err != nil || n == 0 {
		return config{}, fmt.Errorf("invalid PORT %q", port)
	}
	cfg := config{
		addr:    ":" + port,
		webRoot: cmp.Or(env("WEB_ROOT"), "../web/build/client"),
		geoDir:  cmp.Or(env("GEOIP_DIR"), "../data/geoip"),
		geoAuto: true,
		public: publicConfig{
			AnalyticsID: env("GOOGLE_ANALYTICS_ID"),
			AdsenseID:   env("GOOGLE_ADSENSE_ID"),
			AdSlots: adSlots{
				Top: env("AD_SLOT_TOP"), Feed: env("AD_SLOT_FEED"),
				Side: env("AD_SLOT_SIDE"), Bottom: env("AD_SLOT_BOTTOM"),
			},
			ICP: env("ICP"),
		},
	}
	if value := env("GEOIP_AUTO_UPDATE"); value != "" {
		var err error
		if cfg.geoAuto, err = strconv.ParseBool(value); err != nil {
			return config{}, fmt.Errorf("invalid GEOIP_AUTO_UPDATE %q", value)
		}
	}
	var err error
	if cfg.proxies, err = parseCIDRs("TRUSTED_PROXY_CIDRS", env("TRUSTED_PROXY_CIDRS")); err != nil {
		return config{}, err
	}
	if cfg.upstreamFakeIPs, err = parseCIDRs("UPSTREAM_FAKE_IP_CIDRS", env("UPSTREAM_FAKE_IP_CIDRS")); err != nil {
		return config{}, err
	}
	for _, prefix := range cfg.upstreamFakeIPs {
		if !isFakeIPNetwork(prefix) {
			return config{}, fmt.Errorf("UPSTREAM_FAKE_IP_CIDRS entry %q is outside benchmark networks", prefix)
		}
	}
	return cfg, nil
}

func parseCIDRs(key, value string) ([]netip.Prefix, error) {
	var prefixes []netip.Prefix
	for _, raw := range strings.Fields(strings.ReplaceAll(value, ",", " ")) {
		prefix, err := netip.ParsePrefix(raw)
		if err != nil || prefix.Addr().Is4In6() || prefix.Bits() == 0 {
			return nil, fmt.Errorf("invalid %s entry %q", key, raw)
		}
		prefixes = append(prefixes, prefix.Masked())
	}
	return prefixes, nil
}
