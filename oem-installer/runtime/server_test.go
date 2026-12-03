package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const fixtureHost = "127.0.0.1:8765"

func fixture(t *testing.T) (*installerServer, string) {
	t.Helper()
	rootPath := t.TempDir()
	root, err := os.OpenRoot(rootPath)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { root.Close() })

	index := writeFixture(t, rootPath, "web/index.html", "Dualscan")
	apk := writeFixture(t, rootPath, "apks/Dualscan Chat.apk", "Signed APK")
	release := releaseManifest{
		SchemaVersion: 1,
		catalog: catalog{
			Release:      "1.0.0",
			SourceCommit: "test-source",
			Applications: []application{{
				ID:          "dualscan-chat",
				Name:        "Dualscan Chat",
				PackageName: "org.dualscan.chat",
				VersionCode: "1",
				Files: []apkFile{{
					Name:    "Dualscan Chat.apk",
					Size:    apk.Size,
					SHA256:  apk.SHA256,
					Signers: []string{strings.Repeat("a", 64)},
				}},
			}},
		},
		Files: []mediaFile{index, apk},
	}
	data, err := json.Marshal(release)
	if err != nil {
		t.Fatal(err)
	}
	pin := writeFixture(t, rootPath, manifestFileName, string(data)).SHA256
	if _, err := loadMedia(root, strings.Repeat("b", 64)); err == nil {
		t.Fatal("accepted manifest under wrong trusted SHA-256")
	}
	media, err := loadMedia(root, pin)
	if err != nil {
		t.Fatal(err)
	}
	return &installerServer{host: fixtureHost, token: "test-secret", media: media}, rootPath
}

func writeFixture(t *testing.T, root, name, contents string) mediaFile {
	t.Helper()
	file := filepath.Join(root, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(contents), 0600); err != nil {
		t.Fatal(err)
	}
	checksum := sha256.Sum256([]byte(contents))
	return mediaFile{name, int64(len(contents)), hex.EncodeToString(checksum[:])}
}

func request(method, path string) *http.Request {
	r := httptest.NewRequest(method, path, nil)
	r.Host = fixtureHost
	r.RemoteAddr = "127.0.0.1:12345"
	return r
}

func send(s *installerServer, r *http.Request) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	s.ServeHTTP(w, r)
	return w
}

func TestMediaRoutes(t *testing.T) {
	s, root := fixture(t)
	apkPath := "/api/apk/Dualscan%20Chat.apk"
	for _, test := range []struct {
		path string
		want int
	}{
		{"/", http.StatusOK},
		{"/api/catalog", http.StatusOK},
		{"/api/session", http.StatusOK},
		{apkPath, http.StatusOK},
		{"/apks/Dualscan%20Chat.apk", http.StatusNotFound},
		{"/api/apk/..%2f" + manifestFileName, http.StatusNotFound},
	} {
		w := send(s, request(http.MethodGet, test.path))
		if w.Code != test.want {
			t.Errorf("GET %s status = %d, want %d", test.path, w.Code, test.want)
		}
		if w.Header().Get("Content-Security-Policy") == "" || w.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("missing security headers for %s", test.path)
		}
	}
	r := request(http.MethodGet, apkPath)
	r.Header.Set("Range", "bytes=0-5")
	w := send(s, r)
	if w.Code != http.StatusPartialContent || w.Body.String() != "Signed" {
		t.Fatalf("range response = %d %q", w.Code, w.Body)
	}

	writeFixture(t, root, "web/index.html", "Tampered")
	writeFixture(t, root, "apks/Dualscan Chat.apk", "Other file")
	for _, path := range []string{"/", apkPath} {
		w := send(s, request(http.MethodGet, path))
		if w.Code != http.StatusConflict {
			t.Errorf("tampered GET %s status = %d, want 409", path, w.Code)
		}
	}
}

func TestSessionAndIntegrity(t *testing.T) {
	s, root := fixture(t)
	for _, invalid := range []struct {
		host   string
		origin string
		site   string
		token  string
	}{
		{"example.com:8765", "http://" + fixtureHost, "same-origin", s.token},
		{fixtureHost, "http://example.com", "same-origin", s.token},
		{fixtureHost, "http://" + fixtureHost, "same-site", s.token},
		{fixtureHost, "", "same-origin", s.token},
		{fixtureHost, "http://" + fixtureHost, "same-origin", ""},
	} {
		r := request(http.MethodPost, "/api/verify")
		r.Host = invalid.host
		r.Header.Set("Origin", invalid.origin)
		r.Header.Set("Sec-Fetch-Site", invalid.site)
		r.Header.Set("X-Dualscan-Token", invalid.token)
		if w := send(s, r); w.Code != http.StatusForbidden {
			t.Errorf("accepted invalid request %+v, status %d", invalid, w.Code)
		}
	}
	post := func(route string) *httptest.ResponseRecorder {
		r := request(http.MethodPost, route)
		r.Header.Set("Origin", "http://"+fixtureHost)
		r.Header.Set("X-Dualscan-Token", s.token)
		return send(s, r)
	}
	w := post("/api/verify")
	var report integrityReport
	if err := json.Unmarshal(w.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if w.Code != http.StatusOK || report.Checked != 3 || report.Total != 3 || report.Errors == nil || len(report.Errors) != 0 {
		t.Fatalf("intact media report = %d %+v", w.Code, report)
	}

	writeFixture(t, root, manifestFileName, "Changed after server startup")
	w = post("/api/verify")
	if err := json.Unmarshal(w.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if report.Checked != 2 || report.Total != 3 || len(report.Errors) != 1 || !strings.Contains(report.Errors[0], manifestFileName) {
		t.Fatalf("tampered media report = %+v", report)
	}

	stopped := false
	s.shutdown = func() { stopped = true }
	if w := post("/api/shutdown"); w.Code != http.StatusNoContent || !stopped {
		t.Fatalf("shutdown status = %d, stopped = %t", w.Code, stopped)
	}
}

func TestPortConflictUsesLoopback(t *testing.T) {
	occupied, err := listenLoopback(0)
	if err != nil {
		t.Fatal(err)
	}
	defer occupied.Close()
	fallback, err := listenLoopback(occupied.Addr().(*net.TCPAddr).Port)
	if err != nil {
		t.Fatal(err)
	}
	defer fallback.Close()
	ip, _, err := net.SplitHostPort(fallback.Addr().String())
	if err != nil || ip != "127.0.0.1" || occupied.Addr().String() == fallback.Addr().String() {
		t.Fatalf("invalid fallback address %s", fallback.Addr())
	}
}
