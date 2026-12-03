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

func launchChrome(ctx context.Context, url string) error {
	switch runtime.GOOS {
	case "darwin":
		attempt, cancel := context.WithTimeout(ctx, 10*time.Second)
		defer cancel()
		cmd := exec.CommandContext(attempt, "/usr/bin/open", "-b", "com.google.Chrome", url)
		cmd.Dir = "/"
		return cmd.Run()
	case "windows":
		for _, variable := range []string{"ProgramW6432", "ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
			root := os.Getenv(variable)
			if !filepath.IsAbs(root) {
				continue
			}
			chrome := filepath.Join(root, "Google", "Chrome", "Application", "chrome.exe")
			if startChrome(ctx, chrome, url) == nil {
				return nil
			}
		}
		if chrome, err := exec.LookPath("chrome.exe"); err == nil {
			return startChrome(ctx, chrome, url)
		}
	case "linux":
		for _, name := range []string{"google-chrome", "google-chrome-stable", "/opt/google/chrome/google-chrome"} {
			if chrome, err := exec.LookPath(name); err == nil && startChrome(ctx, chrome, url) == nil {
				return nil
			}
		}
	}
	return errors.New("Google Chrome could not be started")
}

func startChrome(ctx context.Context, executable, url string) error {
	if err := ctx.Err(); err != nil {
		return err
	}

	// Launch Chrome with its normal profile and permissions, independently
	// of the USB runtime. A short wait catches immediate launch failures.
	cmd := exec.Command(executable, url)
	cmd.Dir = filepath.Dir(executable)
	if err := cmd.Start(); err != nil {
		return err
	}
	exited := make(chan error, 1)
	go func() { exited <- cmd.Wait() }()
	started := time.NewTimer(500 * time.Millisecond)
	defer started.Stop()
	select {
	case err := <-exited:
		return err
	case <-started.C:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
