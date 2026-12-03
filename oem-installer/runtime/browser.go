package main

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

func launchBrowser(ctx context.Context, url string) error {
	switch runtime.GOOS {
	case "darwin":
		for _, bundle := range []string{"com.google.Chrome", "com.microsoft.edgemac"} {
			attempt, cancel := context.WithTimeout(ctx, 10*time.Second)
			cmd := exec.CommandContext(attempt, "/usr/bin/open", "-b", bundle, url)
			cmd.Dir = "/"
			err := cmd.Run()
			cancel()
			if err == nil {
				return nil
			}
		}
	case "windows":
		for _, browser := range []string{
			"Google/Chrome/Application/chrome.exe",
			"Microsoft/Edge/Application/msedge.exe",
		} {
			for _, variable := range []string{"ProgramW6432", "ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
				root := os.Getenv(variable)
				if !filepath.IsAbs(root) {
					continue
				}
				if startBrowser(filepath.Join(root, filepath.FromSlash(browser)), url) == nil {
					return nil
				}
			}
			if executable, err := exec.LookPath(filepath.Base(browser)); err == nil && startBrowser(executable, url) == nil {
				return nil
			}
		}
	case "linux":
		for _, name := range []string{"google-chrome", "google-chrome-stable", "microsoft-edge", "microsoft-edge-stable"} {
			if executable, err := exec.LookPath(name); err == nil && startBrowser(executable, url) == nil {
				return nil
			}
		}
	}
	return errors.New("Chrome or Edge could not be started")
}

func startBrowser(executable, url string) error {
	cmd := exec.Command(executable, url)
	cmd.Dir = filepath.Dir(executable)
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}
