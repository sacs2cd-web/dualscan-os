# Launch Dualscan OS for macOS

The native launcher opens from Finder on macOS 13 or later and supports both Apple Silicon and Intel. It works with the [Dualscan USB-C Media Edition v1.0.0](https://github.com/sacs2cd-web/dualscan-os/releases/tag/oem-usb-v1.0.0) and a Mac with Google Chrome installed.

## Use the launcher

1. Keep `Launch Dualscan OS.app` in the `DUALSCAN_OS` folder on the USB drive, then open it in Finder. The app finds the media and opens the installer in Chrome.
2. If prompted, choose the `DUALSCAN_OS` folder on the drive. The bundled runtime validates its release manifest before opening the installer.
3. Connect the Android phone to the Mac with a USB data cable. Use **Connect device** in Chrome and approve USB debugging on the phone. Choose and confirm the apps to install.
4. When finished, stop the installer in Chrome or from the Finder app. Wait for it to stop, quit the app, and eject the drive.

The Mac app can also run from a separate folder and use the USB media you select. The web interface, application catalog, original APKs, and Smart Switch backup stay on the USB drive. The runtime listens on `127.0.0.1` and checks media against the manifest pinned to the v1.0.0 release.

## Build the Mac app

From the repository root on a Mac with the Apple Command Line Tools and Go installed, run this local build:

```sh
oem-installer/macos/build.sh --output-dir "$PWD/oem-installer/dist/native-macos"
```

The build produces `Launch Dualscan OS.app` with both architectures. The default build is ad hoc signed for local use. Use an organization’s **Developer ID Application** identity and a configured `notarytool` Keychain profile for distribution:

```sh
oem-installer/macos/build.sh \
  --output-dir "$PWD/oem-installer/dist/native-macos-release" \
  --developer-id 'Developer ID Application: YOUR ORGANIZATION (TEAMID)' \
  --notary-profile YOUR_PROFILE
```

The distribution build attaches Apple’s notarization ticket to the app. For release testing, verify the packaged app on a fresh Mac after extracting it to the intended USB volume and disconnecting the network. [Apple’s notarization workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)
