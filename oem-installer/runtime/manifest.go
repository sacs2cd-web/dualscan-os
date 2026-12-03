package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

const (
	manifestFileName = "Dualscan-OS-Android-OEM-Stack-Manifest.json"
	maxManifestSize  = 16 << 20
	maxWebAssetSize  = 64 << 20
)

// Set by the release build after it inventories the media payload.
var releaseManifestSHA256 string

type application struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	PackageName string    `json:"packageName"`
	VersionName string    `json:"versionName"`
	VersionCode string    `json:"versionCode"`
	MinSDK      int       `json:"minSdk"`
	TargetSDK   int       `json:"targetSdk"`
	MaxSDK      int       `json:"maxSdk,omitempty"`
	ABIs        []string  `json:"abis"`
	Features    []string  `json:"features"`
	Files       []apkFile `json:"files"`
}

type apkFile struct {
	Name    string   `json:"name"`
	Size    int64    `json:"size"`
	SHA256  string   `json:"sha256"`
	Split   string   `json:"split,omitempty"`
	Signers []string `json:"signers"`
}

type catalog struct {
	Release      string        `json:"release"`
	SourceCommit string        `json:"sourceCommit"`
	Applications []application `json:"applications"`
}

type mediaFile struct {
	Path   string `json:"path"`
	Size   int64  `json:"size"`
	SHA256 string `json:"sha256"`
}

type releaseManifest struct {
	SchemaVersion int `json:"schemaVersion"`
	catalog
	Files []mediaFile `json:"files"`
}

type trustedMedia struct {
	root    *os.Root
	catalog catalog
	files   []mediaFile
	web     map[string]mediaFile
	apks    map[string]mediaFile
}

func validDigest(digest string) bool {
	_, err := hex.DecodeString(digest)
	return err == nil && len(digest) == sha256.Size*2 && digest == strings.ToLower(digest)
}

func regularFile(root *os.Root, name string, size int64) (*os.File, error) {
	path := filepath.FromSlash(name)
	// Check before opening so a damaged medium with a FIFO in place of a
	// payload file cannot block the runtime.
	info, err := root.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || (size >= 0 && info.Size() != size) {
		return nil, errors.New("unexpected file type or size")
	}
	file, err := root.Open(path)
	if err != nil {
		return nil, err
	}
	opened, err := file.Stat()
	if err != nil || !os.SameFile(info, opened) || info.Size() != opened.Size() {
		file.Close()
		return nil, errors.New("file changed while opening")
	}
	return file, nil
}

func loadMedia(root *os.Root, expectedDigest string) (*trustedMedia, error) {
	if !validDigest(expectedDigest) {
		return nil, errors.New("this runtime has no trusted release manifest")
	}
	file, err := regularFile(root, manifestFileName, -1)
	if err != nil {
		return nil, fmt.Errorf("open release manifest: %w", err)
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxManifestSize+1))
	if err != nil {
		return nil, fmt.Errorf("read release manifest: %w", err)
	}
	checksum := sha256.Sum256(data)
	if len(data) > maxManifestSize || hex.EncodeToString(checksum[:]) != expectedDigest {
		return nil, errors.New("release manifest does not match the trusted SHA-256")
	}

	var manifest releaseManifest
	if err := json.Unmarshal(data, &manifest); err != nil {
		return nil, fmt.Errorf("decode release manifest: %w", err)
	}
	if manifest.SchemaVersion != 1 || manifest.Release == "" || manifest.SourceCommit == "" || len(manifest.Applications) == 0 {
		return nil, errors.New("invalid release manifest metadata")
	}

	media := &trustedMedia{
		root:    root,
		catalog: manifest.catalog,
		files:   append(manifest.Files, mediaFile{manifestFileName, int64(len(data)), expectedDigest}),
		web:     make(map[string]mediaFile),
		apks:    make(map[string]mediaFile),
	}
	inventory := make(map[string]mediaFile, len(manifest.Files))
	for _, entry := range manifest.Files {
		if !fs.ValidPath(entry.Path) || entry.Path == "." || entry.Path == manifestFileName ||
			strings.ContainsAny(entry.Path, "\\:\x00") || entry.Size < 0 || !validDigest(entry.SHA256) {
			return nil, fmt.Errorf("invalid inventory entry %q", entry.Path)
		}
		if _, exists := inventory[entry.Path]; exists {
			return nil, fmt.Errorf("duplicate inventory entry %q", entry.Path)
		}
		inventory[entry.Path] = entry
		if webPath, ok := strings.CutPrefix(entry.Path, "web/"); ok {
			if entry.Size > maxWebAssetSize {
				return nil, fmt.Errorf("web asset exceeds the size limit: %q", entry.Path)
			}
			media.web[webPath] = entry
		}
	}
	if _, ok := media.web["index.html"]; !ok {
		return nil, errors.New("release inventory is missing web/index.html")
	}
	for _, app := range manifest.Applications {
		if app.ID == "" || app.PackageName == "" || len(app.Files) == 0 {
			return nil, fmt.Errorf("invalid catalog metadata for application %q", app.ID)
		}
		for _, file := range app.Files {
			entry, exists := inventory["apks/"+file.Name]
			if !exists || strings.Contains(file.Name, "/") || file.Size <= 0 ||
				file.Size != entry.Size || file.SHA256 != entry.SHA256 || len(file.Signers) == 0 {
				return nil, fmt.Errorf("catalog and inventory disagree for APK %q", file.Name)
			}
			for _, signer := range file.Signers {
				if !validDigest(signer) {
					return nil, fmt.Errorf("invalid signer metadata for APK %q", file.Name)
				}
			}
			media.apks[file.Name] = entry
		}
	}
	return media, nil
}

type contextReader struct {
	ctx    context.Context
	reader io.Reader
}

func (r contextReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	return r.reader.Read(p)
}

func (m *trustedMedia) verifiedFile(ctx context.Context, entry mediaFile) (*os.File, error) {
	file, err := regularFile(m.root, entry.Path, entry.Size)
	if err != nil {
		return nil, err
	}
	checksum := sha256.New()
	count, err := io.Copy(checksum, contextReader{ctx, io.LimitReader(file, entry.Size+1)})
	if err == nil && (count != entry.Size || hex.EncodeToString(checksum.Sum(nil)) != entry.SHA256) {
		err = errors.New("SHA-256 or size mismatch")
	}
	if err == nil {
		_, err = file.Seek(0, io.SeekStart)
	}
	if err != nil {
		file.Close()
		return nil, err
	}
	return file, nil
}

func (m *trustedMedia) verifiedWebBytes(ctx context.Context, entry mediaFile) ([]byte, error) {
	file, err := regularFile(m.root, entry.Path, entry.Size)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	data, err := io.ReadAll(contextReader{ctx, io.LimitReader(file, entry.Size+1)})
	if err != nil {
		return nil, err
	}
	checksum := sha256.Sum256(data)
	if int64(len(data)) != entry.Size || hex.EncodeToString(checksum[:]) != entry.SHA256 {
		return nil, errors.New("SHA-256 or size mismatch")
	}
	return data, nil
}
