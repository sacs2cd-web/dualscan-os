package main

import (
	"bytes"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"path"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type installerServer struct {
	host     string
	token    string
	media    *trustedMedia
	shutdown func()
}

type integrityReport struct {
	Checked int      `json:"checked"`
	Total   int      `json:"total"`
	Errors  []string `json:"errors"`
}

func (s *installerServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
	w.Header().Set("Permissions-Policy", "usb=(self), camera=(), microphone=(), geolocation=()")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")

	peer, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil || peer != "127.0.0.1" || r.Host != s.host || r.URL.IsAbs() {
		http.Error(w, "Invalid localhost request", http.StatusForbidden)
		return
	}
	origin := "http://" + s.host
	origins := r.Header.Values("Origin")
	if len(origins) > 1 || (len(origins) == 1 && origins[0] != origin) {
		http.Error(w, "Invalid request origin", http.StatusForbidden)
		return
	}
	site := r.Header.Get("Sec-Fetch-Site")
	if site != "" && site != "same-origin" && site != "none" {
		http.Error(w, "Cross-origin requests are unavailable", http.StatusForbidden)
		return
	}

	switch r.URL.Path {
	case "/api/catalog":
		if allowMethods(w, r, http.MethodGet) {
			writeJSON(w, s.media.catalog)
		}
	case "/api/session":
		if allowMethods(w, r, http.MethodGet) {
			writeJSON(w, struct {
				Token string `json:"token"`
			}{s.token})
		}
	case "/api/verify", "/api/shutdown":
		if !allowMethods(w, r, http.MethodPost) {
			return
		}
		if len(origins) != 1 || subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Dualscan-Token")), []byte(s.token)) != 1 {
			http.Error(w, "Missing or invalid local session authorization", http.StatusForbidden)
			return
		}
		if r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			http.Error(w, "Unexpected request body", http.StatusBadRequest)
			return
		}
		if r.URL.Path == "/api/verify" {
			s.verify(w, r)
		} else {
			w.Header().Set("Connection", "close")
			w.WriteHeader(http.StatusNoContent)
			s.shutdown()
		}
	default:
		if !allowMethods(w, r, http.MethodGet, http.MethodHead) {
			return
		}
		if name, ok := strings.CutPrefix(r.URL.Path, "/api/apk/"); ok {
			s.serveAPK(w, r, name)
			return
		}
		s.serveWeb(w, r)
	}
}

func allowMethods(w http.ResponseWriter, r *http.Request, methods ...string) bool {
	for _, method := range methods {
		if r.Method == method {
			return true
		}
	}
	w.Header().Set("Allow", strings.Join(methods, ", "))
	http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	return false
}

func writeJSON(w http.ResponseWriter, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("Write response: %v", err)
	}
}

func (s *installerServer) verify(w http.ResponseWriter, r *http.Request) {
	report := integrityReport{Total: len(s.media.files), Errors: []string{}}
	for _, entry := range s.media.files {
		if r.Context().Err() != nil {
			return
		}
		file, err := s.media.verifiedFile(r.Context(), entry)
		if err != nil {
			report.Errors = append(report.Errors, mediaError(entry.Path, err))
			continue
		}
		file.Close()
		report.Checked++
	}
	writeJSON(w, report)
}

func mediaError(name string, err error) string {
	var pathError *os.PathError
	if errors.As(err, &pathError) {
		err = pathError.Err
	}
	return fmt.Sprintf("%s: %s", name, err)
}

func (s *installerServer) serveAPK(w http.ResponseWriter, r *http.Request, name string) {
	entry, ok := s.media.apks[name]
	if !ok {
		http.NotFound(w, r)
		return
	}
	file, err := s.media.verifiedFile(r.Context(), entry)
	if err != nil {
		log.Printf("APK integrity check: %s", mediaError(entry.Path, err))
		http.Error(w, "APK failed the media integrity check", http.StatusConflict)
		return
	}
	defer file.Close()
	w.Header().Set("Content-Type", "application/vnd.android.package-archive")
	w.Header().Set("Content-Disposition", "attachment")
	http.ServeContent(w, r, name, time.Time{}, file)
}

func (s *installerServer) serveWeb(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	if name == "" {
		name = "index.html"
	}
	entry, ok := s.media.web[name]
	if !ok {
		http.NotFound(w, r)
		return
	}
	data, err := s.media.verifiedWebBytes(r.Context(), entry)
	if err != nil {
		log.Printf("Web integrity check: %s", mediaError(entry.Path, err))
		http.Error(w, "Web application failed the media integrity check", http.StatusConflict)
		return
	}
	switch path.Ext(name) {
	case ".js", ".mjs":
		w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
	case ".css":
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
	case ".html":
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
	}
	http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(data))
}

func listenLoopback(port int) (net.Listener, error) {
	listener, err := net.Listen("tcp4", net.JoinHostPort("127.0.0.1", strconv.Itoa(port)))
	if port == 0 || !portUnavailable(err) {
		return listener, err
	}
	log.Printf("Port %d is in use. Choosing another loopback port.", port)
	return net.Listen("tcp4", "127.0.0.1:0")
}

func portUnavailable(err error) bool {
	if runtime.GOOS == "windows" {
		const (
			wsaAccessDenied = syscall.Errno(10013)
			wsaAddressInUse = syscall.Errno(10048)
		)
		// An exclusive or reserved Windows socket can report access denied.
		return errors.Is(err, wsaAddressInUse) || errors.Is(err, wsaAccessDenied)
	}
	return errors.Is(err, syscall.EADDRINUSE)
}
