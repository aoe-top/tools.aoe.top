package main

import (
	"bytes"
	"compress/gzip"
	"io"
	"io/fs"
	"mime"
	"net/http"
	"os"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"golang.org/x/text/language"
)

var siteLanguages = []string{"zh", "en", "jp", "ko", "es", "fr", "de", "pt", "ru", "it"}
var slugPattern = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)
var legacyPaths = map[string]string{
	"/tools": "/zh", "/tools/password": "/zh/tools/password", "/tools/ip": "/zh/tools/ip", "/tools/md5": "/zh/tools/hash",
}

type staticSite struct {
	directory string
	// verification holds ownership <meta> tags for the language home pages; since is when they took effect.
	verification string
	since        time.Time
}

func (s staticSite) serve(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}
	if r.URL.Query().Has("q") {
		w.Header().Set("X-Robots-Tag", "noindex")
	}
	if r.URL.Path == "/" {
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("Vary", "Cookie, Accept-Language")
		redirectTo(w, r, "/"+preferredLanguage(r), http.StatusFound)
		return
	}
	name := strings.TrimPrefix(r.URL.Path, "/")
	name = strings.TrimSuffix(name, "/")
	parts := strings.Split(name, "/")
	lang := parts[0]
	if !slices.Contains(siteLanguages, lang) {
		lang = "en"
	}
	if !fs.ValidPath(name) || strings.ContainsAny(name, "\\\x00") || slices.ContainsFunc(parts, func(p string) bool {
		return strings.HasPrefix(p, ".")
	}) || strings.Contains(strings.ToLower(r.URL.EscapedPath()), "%2f") {
		s.notFound(w, r, lang)
		return
	}
	if target, ok := legacyPaths["/"+name]; ok {
		redirectTo(w, r, target, http.StatusMovedPermanently)
		return
	}
	if localizedPage(parts) {
		if len(parts) == 2 && parts[1] == "404" {
			s.notFound(w, r, lang)
			return
		}
		if len(parts) == 1 && s.verification != "" &&
			(s.serveVerified(w, r, name+"/index.html", lang) || s.serveVerified(w, r, name+".html", lang)) {
			return
		}
		if s.serveFile(w, r, name+"/index.html", lang) || s.serveFile(w, r, name+".html", lang) {
			return
		}
	} else if !strings.HasSuffix(r.URL.Path, "/") && path.Ext(name) != "" && path.Ext(name) != ".html" &&
		!(strings.HasSuffix(name, ".gz") && precompressible(strings.TrimSuffix(name, ".gz"))) && s.serveFile(w, r, name, "") {
		return
	}
	s.notFound(w, r, lang)
}

func preferredLanguage(r *http.Request) string {
	if cookie, err := r.Cookie("lang"); err == nil && slices.Contains(siteLanguages, cookie.Value) {
		return cookie.Value
	}
	if header := r.Header.Get("Accept-Language"); len(header) <= 2048 {
		tags, _, _ := language.ParseAcceptLanguage(header)
		for _, tag := range tags {
			base, _ := tag.Base()
			code := base.String()
			if code == "ja" {
				code = "jp"
			}
			if slices.Contains(siteLanguages, code) {
				return code
			}
		}
	}
	return "en"
}

func localizedPage(parts []string) bool {
	if !slices.Contains(siteLanguages, parts[0]) {
		return false
	}
	switch len(parts) {
	case 1:
		return true
	case 2:
		switch parts[1] {
		case "favorites", "recent", "about", "privacy", "terms", "sitemap", "404":
			return true
		}
	case 3:
		return (parts[1] == "tools" || parts[1] == "category") && slugPattern.MatchString(parts[2])
	case 4:
		return parts[1] == "tools" && slugPattern.MatchString(parts[2]) && slugPattern.MatchString(parts[3])
	}
	return false
}

func redirectTo(w http.ResponseWriter, r *http.Request, target string, status int) {
	if r.URL.RawQuery != "" {
		target += "?" + r.URL.RawQuery
	}
	http.Redirect(w, r, target, status)
}

func (s staticSite) openFile(name string) (*os.File, fs.FileInfo, bool) {
	root, err := os.OpenRoot(s.directory)
	if err != nil {
		return nil, nil, false
	}
	defer root.Close()
	info, err := root.Stat(name)
	if err != nil || !info.Mode().IsRegular() {
		return nil, nil, false
	}
	f, err := root.Open(name)
	if err != nil {
		return nil, nil, false
	}
	info, err = f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		f.Close()
		return nil, nil, false
	}
	return f, info, true
}

func (s staticSite) serveFile(w http.ResponseWriter, r *http.Request, name, lang string) bool {
	f, info, ok := s.openRepresentation(w, r, name)
	if !ok {
		return false
	}
	defer f.Close()
	if lang != "" {
		w.Header().Set("Content-Language", htmlLanguage(lang))
	}
	switch path.Ext(name) {
	case ".xml":
		// System MIME databases disagree on XML, including gzipped sitemaps.
		w.Header().Set("Content-Type", "application/xml")
	case ".data":
		w.Header().Set("Content-Type", "text/x-script")
		w.Header().Set("X-Robots-Tag", "noindex")
	}
	w.Header().Set("Cache-Control", "public, max-age=0, must-revalidate")
	if strings.HasPrefix(name, "assets/") && fingerprintPattern.MatchString(path.Base(name)) {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	}
	if w.Header().Get("Content-Encoding") == "gzip" {
		w.Header().Set("Content-Length", strconv.FormatInt(info.Size(), 10))
	}
	http.ServeContent(w, r, name, info.ModTime(), f)
	return true
}

// serveVerified serves a home page with the ownership tags added before </head>.
// The .gz sibling lacks the tags, so the page is compressed per request instead.
// shortcut: no cache of the compressed page; add one keyed by file modtime if home pages get hot.
func (s staticSite) serveVerified(w http.ResponseWriter, r *http.Request, name, lang string) bool {
	f, info, ok := s.openFile(name)
	if !ok {
		return false
	}
	page, err := io.ReadAll(f)
	_ = f.Close()
	at := bytes.Index(page, []byte("</head>"))
	if err != nil || at < 0 {
		return false
	}
	page = slices.Concat(page[:at], []byte(s.verification), page[at:])
	// A cache holding the build's untagged copy must not get a 304 for it.
	modified := info.ModTime()
	if s.since.After(modified) {
		modified = s.since
	}
	w.Header().Add("Vary", "Accept-Encoding")
	w.Header().Set("Content-Language", htmlLanguage(lang))
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=0, must-revalidate")
	if r.Header.Get("Range") == "" && acceptsGzip(r.Header.Values("Accept-Encoding")) {
		var zipped bytes.Buffer
		zw := gzip.NewWriter(&zipped)
		_, _ = zw.Write(page)
		_ = zw.Close()
		page = zipped.Bytes()
		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Set("Content-Length", strconv.Itoa(len(page)))
	}
	http.ServeContent(w, r, name, modified, bytes.NewReader(page))
	return true
}

func precompressible(name string) bool {
	switch path.Ext(name) {
	case ".html", ".js", ".css", ".xml", ".mjs", ".svg", ".wasm":
		return true
	}
	return false
}

func acceptsGzip(header []string) bool {
	wildcard := false
	accepted, specified := false, false
	for entry := range strings.SplitSeq(strings.Join(header, ","), ",") {
		coding, params, _ := strings.Cut(entry, ";")
		coding = strings.ToLower(strings.TrimSpace(coding))
		if coding != "gzip" && coding != "*" {
			continue
		}
		acceptable := true
		if params != "" {
			key, value, valid := strings.Cut(params, "=")
			weight, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
			acceptable = valid && strings.EqualFold(strings.TrimSpace(key), "q") && err == nil && weight > 0 && weight <= 1
		}
		if coding == "gzip" {
			specified, accepted = true, accepted || acceptable
		} else {
			wildcard = wildcard || acceptable
		}
	}
	if specified {
		return accepted
	}
	return wildcard
}

func (s staticSite) openRepresentation(w http.ResponseWriter, r *http.Request, name string) (*os.File, fs.FileInfo, bool) {
	f, info, ok := s.openFile(name)
	if !ok || !precompressible(name) {
		return f, info, ok
	}
	w.Header().Add("Vary", "Accept-Encoding")
	if r.Header.Get("Range") == "" && acceptsGzip(r.Header.Values("Accept-Encoding")) {
		if zipped, gzInfo, present := s.openFile(name + ".gz"); present && gzInfo.Size() > 0 {
			_ = f.Close()
			w.Header().Set("Content-Encoding", "gzip")
			w.Header().Set("Content-Type", mime.TypeByExtension(path.Ext(name)))
			return zipped, gzInfo, true
		} else if present {
			_ = zipped.Close()
		}
	}
	return f, info, true
}

var fingerprintPattern = regexp.MustCompile(`-[A-Za-z0-9_-]{8}\.[^.]+$`)

func (s staticSite) notFound(w http.ResponseWriter, r *http.Request, lang string) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Robots-Tag", "noindex")
	for _, candidate := range slices.Compact([]string{lang, "en"}) {
		for _, name := range []string{candidate + "/404/index.html", candidate + "/404.html"} {
			f, info, ok := s.openRepresentation(w, r, name)
			if !ok {
				continue
			}
			defer f.Close()
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Content-Language", htmlLanguage(candidate))
			w.Header().Set("Content-Length", strconv.FormatInt(info.Size(), 10))
			w.WriteHeader(http.StatusNotFound)
			if r.Method != http.MethodHead {
				_, _ = io.Copy(w, f)
			}
			return
		}
	}
	http.NotFound(w, r)
}

func (s staticSite) ready() bool {
	for _, name := range []string{"en/index.html", "en.html"} {
		if f, info, ok := s.openFile(name); ok {
			_ = f.Close()
			if info.Size() > 0 {
				return true
			}
		}
	}
	return false
}

func htmlLanguage(lang string) string {
	if lang == "jp" {
		return "ja"
	}
	return lang
}
