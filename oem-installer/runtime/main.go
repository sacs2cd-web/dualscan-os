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

func main() {
	log.SetFlags(0)
	port := flag.Int("port", 8765, "preferred localhost port (0 chooses an available port)")
	noBrowser := flag.Bool("no-browser", false, "start without opening Google Chrome")
	flag.Parse()
	if flag.NArg() != 0 || *port < 0 || *port > 65535 {
		log.Fatal("Use --help for the supported launcher options.")
	}
	if err := run(*port, *noBrowser); err != nil {
		log.Fatal(err)
	}
	log.Print("Dualscan runtime stopped. Eject the USB drive using your operating system.")
}

func run(port int, noBrowser bool) error {
	executable, err := os.Executable()
	if err != nil {
		return fmt.Errorf("locate runtime: %w", err)
	}
	executable, err = filepath.EvalSymlinks(executable)
	if err != nil {
		return fmt.Errorf("resolve runtime location: %w", err)
	}
	root, err := os.OpenRoot(filepath.Dir(filepath.Dir(executable)))
	if err != nil {
		return fmt.Errorf("open USB media: %w", err)
	}
	defer root.Close()
	media, err := loadMedia(root, releaseManifestSHA256)
	if err != nil {
		return err
	}

	listener, err := listenLoopback(port)
	if err != nil {
		return fmt.Errorf("start localhost server: %w", err)
	}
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
	if !noBrowser {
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
