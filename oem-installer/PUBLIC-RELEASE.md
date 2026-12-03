# Dualscan™ OS Android OEM Stack

**USB-C Media Edition · Complete Offline Edition · v1.0.0 release candidate 1**

Deploy 14 Dualscan OEM applications to an authorized Android device from a USB-C drive, directly through Google Chrome or Microsoft Edge. Run the launcher from the drive, connect the phone by USB, and choose the apps to install or update. The installer works offline and with the browser signed out. The original Samsung Smart Switch backup is included for a separate Galaxy restore workflow.

![Dualscan OS installer showing the Android Device Manager and the 14-app OEM library](artwork/dualscan-oem-stack.png)

## Download

- [Complete USB-C installer ZIP, approximately 2.06 GB](https://github.com/sacs2cd-web/dualscan-os/releases/download/oem-usb-v1.0.0-rc.1/Dualscan-OS-Android-OEM-Stack-USB-C.zip)
- [Release manifest with package metadata and SHA-256 hashes](https://github.com/sacs2cd-web/dualscan-os/releases/download/oem-usb-v1.0.0-rc.1/Dualscan-OS-Android-OEM-Stack-Manifest.json)
- [SHA-256 checksums for the ZIP and manifest](https://github.com/sacs2cd-web/dualscan-os/releases/download/oem-usb-v1.0.0-rc.1/Dualscan-OS-Android-OEM-Stack-SHA256.txt)

## Run the installer offline

1. Verify the ZIP and manifest against the downloaded checksums. Extract the ZIP and copy the entire `DUALSCAN_OS` folder to an exFAT USB-C drive.
2. Connect the drive to a computer with Chrome or Edge already installed. Run the launcher for your operating system from `DUALSCAN_OS`.

   | Computer | USB drive launcher | Included runtimes |
   | --- | --- | --- |
   | Windows | `Launch Dualscan OS.cmd` | x64 and ARM64 |
   | macOS | `Launch Dualscan OS.command` | Intel and Apple Silicon |
   | Linux | `Launch Dualscan OS.sh` | x64 and ARM64 |

3. Run **Verify USB media** in the installer. Unlock your Android phone, turn on **USB debugging** in Developer options and connect it to the same computer with a data-capable cable. Choose **Connect device**, select the phone in the browser chooser and approve the debugging request on the phone.
4. Select one app, a batch, or the full stack. Review the device compatibility report and confirm deployment. The console shows installation progress and any packages the installer skips or Android rejects.
5. Wait for installations to finish, shut down the installer, then use the computer’s eject command before removing the drive.

See checksum commands, browser and USB setup, and media mastering instructions in the [operator and build guide](README.md).

If Chrome reports a busy ADB interface, check for a background desktop ADB server. It can hold the phone’s USB interface after the app that started it closes. If Android platform-tools is already installed, `adb kill-server` releases that server’s USB claim. [Tango WebADB connection guide](https://tangoadb.dev/1.0.0/tango/daemon/usb/).

## How the USB-C installer works

The USB-C drive is passive storage for the Go launcher, the browser bundle, the signed APKs, the application catalog and the restore backup. The computer runs the launcher from the drive, serves the interface at `127.0.0.1` and opens the browser. Chrome or Edge then uses WebUSB to reach the phone’s built-in Android Debug Bridge (ADB) over the phone’s own USB cable. The computer and phone carry out deployment while the drive supplies the files.

![Dualscan USB-C workflow showing the storage drive and Android phone connected to the host computer](artwork/dualscan-usb-c-workflow.png)

The interface is built with React, TypeScript and Vite and uses Tango WebADB. It checks Android API level, CPU architecture, package version and available storage, then uses Android’s package installer for authorized installs and updates. The same deployment workflow supports split APKs. Installation history lives in the browser’s local storage. APKs keep their original signatures, and the runtime checks their SHA-256 hashes against its pinned release manifest before serving them.

## Included application library

All 14 entries are standalone APKs. Minimum API values come from the individual APK manifests. The installer uses ADB shell v2, available on Android 7 and later, and relies on Android’s package installer for the final install or update decision.

| Application | Included version | Minimum Android API |
| --- | --- | ---: |
| Bishiki Draw | 0.4.10 | 26 |
| Diamond Player | 1.4.3 | 34 |
| Dualscan Chat | 1.5.17-dualscan.1 | 21 |
| LDAC Activator | 1.4 | 29 |
| Dualscan Share Lite | 1.1.1 | 26 |
| Typelocker Gmail | 1.0 | 24 |
| Typelocker Outlook | 1.0 | 24 |
| USPS Banking | 2.4.5.6 | 22 |
| USPS Money | 1.0.8 | 28 |
| USPS Postal Cash | 1.0.3 | 28 |
| USPS Wallet | 0.48.27-noqr-walletmode-biometric | 27 |
| VisaUSD | 1.0.17 | 28 |
| VisaUSD PoS | 1.0.2 | 28 |
| VisaUSD Wallet | 3.0.2 | 26 |

For the exact package identifiers, version codes, ABIs and signer fingerprints, use the [release manifest](https://github.com/sacs2cd-web/dualscan-os/releases/download/oem-usb-v1.0.0-rc.1/Dualscan-OS-Android-OEM-Stack-Manifest.json).

## Samsung Smart Switch restore

The ZIP preserves the original `DUALSCAN_OS/SmartSwitchBackup2` tree with all 258 files verified byte-for-byte. For a compatible Galaxy, copy the intact `SmartSwitchBackup2` folder to the root of a drive the phone can read, connect it to the phone and choose the external-storage restore option in Samsung Smart Switch. Samsung Smart Switch manages restoration on the receiving Galaxy. [Restore instructions](README.md#restore-the-original-samsung-backup).

## Release candidate verification

| Check | Result |
| --- | --- |
| Physical Android deployment | On a NUU S6702X running Android 14 (API 34), Apple Silicon macOS and Chrome WebUSB installed all 14 APKs. Zero skipped and zero failed. |
| Portable media | Native Apple Silicon runtime and read-only exFAT launch tested. |
| Split packages, updates and cancellation | Exercised on an Android 16 emulator through Tango’s ADB server transport. |
| Original payload integrity | Verified all 14 standalone APK signatures and the 258-file Smart Switch tree against the source inventory. |
| Further acceptance testing | Windows and physical Samsung Galaxy and Google Pixel runs are pending. The Samsung Smart Switch restore follows its own acceptance workflow. |

The original Diamond Player and Dualscan Share Lite APKs verify under a certificate named **Android Debug**. The original VisaUSD Wallet certificate identifies **Test Release / Test Track**. This candidate preserves those APKs and their signing identities. Customer release review will cover those signer identities, host launcher signing and notarization, and the remaining hardware checks. [Release acceptance record](README.md#acceptance-record).

## Source and notices

- [Installer source at the release tag](https://github.com/sacs2cd-web/dualscan-os/tree/oem-usb-v1.0.0-rc.1/oem-installer)
- Dualscan Chat’s GPL source and build instructions are included in the repository. [Dualscan Chat source](../sources/dualscan-chat).
- The release preserves original copyright, license and third-party notices. [Dualscan OS license](../LICENSE), [third-party notices](../THIRD_PARTY_NOTICES.md).

### Website summary

> Dualscan™ OS Android OEM Stack USB-C Media Edition brings 14 signed OEM applications to one offline installer. Launch it from a USB-C drive in Chrome or Edge, authorize your Android phone, and deploy the apps you select over USB. The release candidate also includes the original Samsung Smart Switch backup for compatible Galaxy devices.
