package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"
)

type runtimeOptions struct {
	port      int
	noBrowser bool
	mediaRoot string
	printURL  bool
}

func main() {
	log.SetFlags(0)
	var options runtimeOptions
	flag.IntVar(&options.port, "port", 8765, "preferred localhost port (0 chooses an available port)")
	flag.BoolVar(&options.noBrowser, "no-browser", false, "start without opening Google Chrome")
	flag.StringVar(&options.mediaRoot, "media-root", "", "absolute path to the DUALSCAN_OS media directory")
	flag.BoolVar(&options.printURL, "print-url", false, "write the ready localhost URL to standard output")
	flag.Parse()
	if flag.NArg() != 0 || options.port < 0 || options.port > 65535 {
		log.Fatal("Use --help for the supported launcher options.")
	}
	if err := run(options); err != nil {
		log.Fatal(err)
	}
	log.Print("Dualscan runtime stopped. Eject the USB drive using your operating system.")
}

func openMediaRoot(mediaRoot string) (*os.Root, error) {
	if mediaRoot == "" {
		executable, err := os.Executable()
		if err != nil {
			return nil, fmt.Errorf("locate runtime: %w", err)
		}
		executable, err = filepath.EvalSymlinks(executable)
		if err != nil {
			return nil, fmt.Errorf("resolve runtime location: %w", err)
		}
		mediaRoot = filepath.Dir(filepath.Dir(executable))
	} else if !filepath.IsAbs(mediaRoot) {
		return nil, errors.New("--media-root must be an absolute directory path")
	}
	root, err := os.OpenRoot(mediaRoot)
	if err != nil {
		return nil, fmt.Errorf("open USB media: %w", err)
	}
	return root, nil
}

func run(options runtimeOptions) error {
	root, err := openMediaRoot(options.mediaRoot)
	if err != nil {
		return err
	}
	defer root.Close()
	media, err := loadMedia(root, releaseManifestSHA256)
	if err != nil {
		return err
	}

	listener, err := listenLoopback(options.port)
	if err != nil {
		return fmt.Errorf("start localhost server: %w", err)
	}
	defer listener.Close()
	host := listener.Addr().String()
	url := "http://" + host + "/"

	var sessionSecret [32]byte
	rand.Read(sessionSecret[:])
	stop, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	server := &http.Server{
		Handler: &installerServer{
			host:     host,
			token:    hex.EncodeToString(sessionSecret[:]),
			media:    media,
			shutdown: cancel,
		},
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       30 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()

	log.Printf("Dualscan™ OS USB-C Media Edition %s", media.catalog.Release)
	log.Printf("Open %s in Google Chrome.", url)
	log.Print("Choose Stop installer in Chrome or press Ctrl+C to stop.")
	if options.printURL {
		if _, err := fmt.Fprintln(os.Stdout, url); err != nil {
			return fmt.Errorf("write localhost URL: %w", err)
		}
	}
	if !options.noBrowser {
		go func() {
			if err := launchChrome(stop, url); err != nil && stop.Err() == nil {
				log.Printf("Could not open Google Chrome automatically. Leave this launcher running and paste %s into Chrome.", url)
			}
		}()
	}

	select {
	case err := <-done:
		if !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("serve installer: %w", err)
		}
	case <-stop.Done():
		shutdown, cancelShutdown := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancelShutdown()
		if err := server.Shutdown(shutdown); err != nil {
			log.Print("Closing remaining media reads.")
			server.Close()
		}
		if err := <-done; !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("serve installer: %w", err)
		}
	}
	return nil
}
