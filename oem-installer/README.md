# Dualscan™ OS Android OEM Stack

**USB-C Media Edition · Complete Offline Edition · v1.0.0**

Deploy 14 standalone OEM apps from a macOS, Windows, or Linux computer running Google Chrome. The USB-C package also includes the original October 26, 2026 Samsung Smart Switch export.

The [native Mac launcher](macos/README.md) is a Finder app for the v1.0.0 USB-C media. It can open the matching media beside the app or use a folder you select.

## Use the installer from USB-C media

Use a computer with Google Chrome already installed. Connect the Dualscan USB-C drive and the Android phone to that computer. The launcher serves the installer at `127.0.0.1` and opens Chrome. Chrome uses WebUSB to connect to Android’s built-in ADB through the phone’s data cable. Keep both connected while deploying. The installer works offline and with Chrome signed out. Only the OEM apps you confirm are installed. Google’s developer-verification requirements allow ADB installation of unregistered APKs. [Android developer verification FAQ](https://developer.android.com/developer-verification/guides/faq).

1. On the USB-C drive, open `DUALSCAN_OS` and run the launcher for your computer.

   | Computer | Launcher | How to open it |
   | --- | --- | --- |
   | macOS (Intel or Apple Silicon) | `Launch Dualscan OS.command` | Double-click in Finder. |
   | Windows (x64 or ARM64) | `Launch Dualscan OS.cmd` | Double-click in File Explorer. |
   | Linux (x64 or ARM64) | `Launch Dualscan OS.sh` | Use your file manager’s run or execute action. From a terminal opened in the folder, run `sh './Launch Dualscan OS.sh'`. |

2. The launcher starts its bundled runtime and opens the installer in Google Chrome. If Chrome is installed in a custom location, open the address printed by the launcher in Chrome. The runtime selects a free loopback port when port 8765 is already taken.
3. Run **Verify USB media**. Unlock the Android device, enable **USB debugging** in Developer options and connect it with a data-capable cable. Choose **Connect device**, pick the intended device in the browser chooser and approve the debugging request on the device. Windows may require the device vendor's ADB USB driver. Linux may require the Android USB device permissions provided by its distribution.
4. Review the compatibility report, choose an application or select a batch, then confirm deployment to the displayed device. Android applies its normal package signing, update and installation restrictions. Installation results appear in the console and history.
5. Wait until deployment finishes, choose the installer’s shutdown command, and wait for the launcher to exit. Disconnect the phone and use the operating system’s Eject or Safely Remove command before pulling the USB-C drive. In a terminal, `Ctrl+C` also stops the runtime.

Compatibility is evaluated from build-catalog metadata and the connected device. It depends on enabled USB debugging, its Android version, storage, ABI and permissions. Where the package installer reports a signing-key conflict or a blocked update, retain the existing app and use the diagnostics to identify the matching release. Android's package manager makes the final install decision.

The browser stores ADB authorization keys and installation history locally. Removing site data or switching browsers can remove those records, and a different fallback port uses a separate browser store. Some deployed OEM apps may have online features separate from this installer.

## Restore the original Samsung backup

Use the **Samsung Image Restore** section for a separate workflow on a compatible Samsung Galaxy. The unmodified backup is included at `DUALSCAN_OS/SmartSwitchBackup2`. To prepare the backup for Samsung Smart Switch, copy the intact `SmartSwitchBackup2` directory to the root of a USB-C device that the phone can read. You can use spare space at the root of the installer drive or a second drive. The resulting path on the restore drive is `SmartSwitchBackup2/…`.

Connect that drive to the Galaxy. In Samsung's Smart Switch app select the external storage control, choose the backup under **Restore from** and select the available content categories. Menu labels vary by Galaxy model and app version. Keep the drive connected until Smart Switch finishes. Smart Switch may prompt for the backup’s original encryption settings or credentials on a compatible receiving device. [Samsung's Smart Switch transfer guide](https://www.samsung.com/sg/support/apps-services/how-to-use-the-smart-switch-app-to-transfer-data-between-galaxy-devices/).

Samsung Smart Switch handles data restoration and any required decryption on supported Galaxy devices. `RESTORE.md` is retained from the original repository as a historical guide. `BACKUP_SHA256.json` identifies the exact export included here.

## Build and master release media

On a build machine, install Git with Git LFS, Node.js 24.22.3, Python 3.12, Go 1.27.4, Java and Android SDK build-tools 36.0.0. Package mastering uses the Android SDK and Go only on the build machine. The target computer runs the packaged launcher and browser.

Run from the source repository root. Set the Android SDK path for your machine and choose a new output directory on a filesystem with at least 5 GiB free for the unpacked master and ZIP.

```sh
git lfs pull --include="SmartSwitchBackup2/**,USTFD USPS CRADA APPS Oct 2026/**"
npm --prefix oem-installer/web ci
npm --prefix oem-installer/web run build
python3 oem-installer/release/package.py \
  --android-build-tools "$ANDROID_SDK_ROOT/build-tools/36.0.0" \
  --output oem-installer/dist
```

The builder matches the working assets to the source commit’s tracked inventories, validates the Git LFS pointers and rejects unresolved or changed payloads. It validates the APK signatures with Android's `apksigner`, extracts compatibility metadata from the APKs and preserves their original bytes. The resulting runtime embeds the generated release manifest’s SHA-256. Browser assets and individual APKs are checked against that manifest when served. The **Verify USB media** action checks the manifest's complete payload inventory. The per-media SHA-256 text also covers the runtime binaries and the manifest itself. [Android APK signature verification](https://developer.android.com/tools/apksigner).

For a future split release, record the base and each split APK in both source release inventories. Set `split` to the exact Android split name on each split record in `manifests/oem-apk-release.json`. Each set requires one base APK and matching package ID, version code and signer set throughout. The current library contains 14 standalone APKs.

The output contains `DUALSCAN_OS/`, `Dualscan-OS-Android-OEM-Stack-USB-C.zip`, `Dualscan-OS-Android-OEM-Stack-Manifest.json`, and `Dualscan-OS-Android-OEM-Stack-SHA256.txt`. The ZIP has stable ordering, timestamps and modes and is uncompressed. With the same source, pinned toolchain and frontend dependencies, independent builds can be compared by digest. The workflow **Dualscan USB-C installer** runs source checks and offers a manual full build. The option to retain the full archive as a GitHub Actions artifact is off by default.

1. Obtain the archive and its checksum text through the approved release channel. Verify them on a trusted computer. On Linux run `sha256sum -c Dualscan-OS-Android-OEM-Stack-SHA256.txt` beside the ZIP and external manifest. On macOS use `shasum -a 256 -c Dualscan-OS-Android-OEM-Stack-SHA256.txt`. On Windows use `Get-FileHash -Algorithm SHA256` for each file named in the checksum text and compare each result. Media-side, the identically named checksum file inside `DUALSCAN_OS/` covers the individual media files.
2. Use a verified, freshly formatted exFAT USB-C drive with sufficient space. Extract the archive or copy the unpacked master, retaining the top-level `DUALSCAN_OS` folder and its full contents. If the archive extractor did not preserve executable permissions on a POSIX host, a shell can invoke the launcher with `/bin/sh` as long as the volume permits executing the native runtime. Follow the host's normal policies for executing software on removable volumes.
3. Compare hashes from the copied drive. Launch from the drive with the network disconnected, verify the media, then exit using the safe-removal workflow. Set the media’s write protection when supported by the device.
4. Record the host OS, Chrome version, media verification result, and deployment outcome for each test run.

### Verification

The Apple Silicon launcher opened Chrome directly from a read-only exFAT test volume. The full OEM stack installed on a NUU S6702X running Android 14 through desktop Chrome WebUSB. Windows and Linux builds target x64 and ARM64. The Android device serves as the USB ADB target.

The two original APKs Diamond Player and Dualscan Share Lite verify with a certificate named **Android Debug**. The VisaUSD Wallet certificate identifies **Test Release / Test Track**. The package preserves the original APKs and their signatures. Host execution is subject to the computer’s normal removable-media and software trust policies. The manifest pin assumes a trusted copy of the runtime. License, corresponding-source, and third-party terms are in the included notices. [Original license](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md).

Copyright © 2026 Dualscan LLC. All rights reserved. Original material retains its existing notices. The new USB-C installer adds a browser-based deployment interface and portable launcher to the original release.
