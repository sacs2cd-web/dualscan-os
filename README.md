# Dualscan™ OS

**Your ecosystem. Anywhere.** A Samsung Smart Switch USB-C distribution from **Dualscan LLC**, with wallets, Typelocker tools, Diamond Player, a separate OEM app collection, and **191 artwork files**.

![Dualscan OS USB-C edition](docs/assets/dualscan-usb-c.png)

**[Non-commercial use](LICENSE)** · Commercial use and distribution require a separate written license from Dualscan LLC.

## Digital Debit® Wallet Manager

[Download Wallet Manager for USB-C](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/wallet-manager/Dualscan-Wallet-Manager-2026-12-25.zip) · [Setup and checksums](wallet-manager/)

Open the standalone HTML from your Dualscan™ USB-C drive. Select the drive first, then choose an encrypted `.db` backup inside the viewer. Keep the viewer and your backups separate from `SmartSwitchBackup2`.

## Restore from USB-C

1. On this repository, choose **Code → Download ZIP**. GitHub creates the archive; the restore folder is committed directly, not supplied as a prebuilt ZIP.
2. Extract the complete downloaded repository on your computer and run the integrity verifier below. Open the extracted repository wrapper to find the supplied folders.
3. Copy **only the intact `SmartSwitchBackup2` restore folder** out of the extracted repository wrapper to the **root of a USB-C drive**. Do not rename it, change its contents, or nest it inside `dualscan-os-main`. The separate OEM apps, art collection and video are companion materials, not folders to insert into this backup.
4. Connect the USB drive to a compatible Samsung Galaxy device. Open **Settings → Accounts and backup → Smart Switch**, then its external-storage / SD-card control.
5. Under **Restore from**, choose **USB storage**, select the supplied backup and available categories, and tap **Restore**. Keep the drive connected until completion.
6. Return to the home screen, open the restored apps, and complete any account, storage or biometric setup they request on the receiving device.

```text
USB-C drive/
└── SmartSwitchBackup2/
    └── [original device and backup folders, unchanged]
```

The receiving-device path is Samsung Smart Switch on **compatible Galaxy devices**. This is an application/settings restore distribution; it does not flash a replacement Android firmware image. Diamond’s exact USB bit-perfect path requires **Android 14/API 34 or later**, a compatible audio HAL and USB DAC, and a supported source format. Android 14 on an arbitrary device does not by itself establish either Smart Switch restore support or bit-perfect support.

See [RESTORE.md](RESTORE.md) and [Samsung’s external-storage instructions](https://www.samsung.com/sg/support/apps-services/how-to-use-the-smart-switch-app-to-transfer-data-between-galaxy-devices/).

The original demonstration video, standalone OEM apps and art collection are included alongside the restore folder in the repository. The [project page](https://dualscan.cloud/) also has a video player and a guided screenshot tour. It is published with GitHub Pages from `main` → `/docs`; the page is static HTML, CSS and JavaScript.

## Current Smart Switch image and standalone app updates

The current `SmartSwitchBackup2` is the owner's October 26 Galaxy export, timestamp `1792990163950`, replacing the previous restore tree. It contains 258 files totaling **1,501,092,249 bytes**. Package-container filenames identify Postal Cash, the retained USPS Banking and legacy USPS Wallet apps, Bishiki DRAW and VisaUSD; encrypted restored APK versions have not been independently decoded or verified by a receiving-device restore.

**Already restored an earlier image?** Install [**VisaUSD 1.0.17 — build 19**](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/USTFD%20USPS%20CRADA%20APPS%20Oct%202026/VisaUSD-1.0.17.apk) over the existing VisaUSD app and choose **Update**. **Do not uninstall or clear its data.** This preserves the wallet/PIN and adds caller-verified Gaming Credits approval, recoverable signed match receipts, and full From/To addresses in Gaming Credits activity. Production wallet features outside the scoped Gaming Credits addon are preserved from the 1.0.16 source baseline. The older standalone VisaUSD 1.0.15 APK was removed from the current OEM folder.

Install [**Bishiki Draw! 0.4.10 — build 15**](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/USTFD%20USPS%20CRADA%20APPS%20Oct%202026/Bishiki-Draw-0.4.10.apk) on each player phone. Four seats support private phone hands, named CPU opponents, optional public DeX/compatible Android 16 QPR3+ TV output, saved Draw Groups and Tor Play Dates. Competitive Mode uses only non-redeemable Gaming Credits with no cash value or VisaUSD conversion. Easy, Normal, Hard and Championship are CPU difficulties; Normal is the default. Equal entries begin at 7 each (28 total); All In uses the lowest freshly approved available table balance. Mobile matches open in landscape with a shared four-seat board above each phone’s own private hand. Swipe horizontally through large hands, including 20 cards. Connecting the Room Admin to a TV moves the public arena there and leaves phones in the private-hand companion view; unplugging restores each phone’s shared board without restarting the round. Settings has independent Music and Effects volume sliders plus Bass Boost, saved at 100% by default. Completed rounds show results over the board without moving the private hand tray. Use DEAL AGAIN to stay at the table, or LEAVE ROOM to return to the main lobby. Room Admin exit closes the live room; saved Draw Groups are retained. Competitive exit waits for Gaming Credits confirmation. In TV sessions, every player phone returns to portrait using the Room Admin’s shared display state; disconnecting the TV restores the landscape mobile board. Card-back titles stay centered beneath the official Diamond. TV and phone turn arrows share the current clockwise/counterclockwise direction, including Reverse changes. Choosing a Prism or Draw Four color closes the picker and leaves PLAY CARD ready for the chosen suit. Public TV card updates preserve the existing Bishiki artwork and background nodes instead of rebuilding the scene. Competitive TV results keep the existing public arena mounted through phone wallet confirmations. Wallet ActivityResult requests explicitly target the phone display, and display-change notifications no longer recreate an unchanged TV Presentation. Native audio recovers audio focus across TV and app transitions, and retries playback after an output-route failure. Game rules and VisaUSD Wallet are unchanged. Tor starts automatically for mutually verified friends and saved Draw Groups while Draw is open. Each verified peer uses an available same-Wi-Fi/LAN route, saved Bluetooth route, then Tor; nearby and remote players can share one four-seat table. An explicit Tor Off selection stays off until RESUME AUTO is selected. The app and updated player manual use the current Bishiki Draw logo. Keep both apps open and online for Tor messages; a force-stopped app cannot be woken. The lobby banner keeps Bishiki’s full body visible on desktop and phone screens. The Room Admin can enlarge the live invitation on the phone and connected TV; Close/Back dismisses both. The scanner uses supported continuous autofocus with fallback. After the daily reset, Draw refreshes the signed VisaUSD wallet link and resumes entry approval automatically. A green animated turn-flow arrow follows the real direction on TV and mobile and reverses with Reverse. Its course stays clear of cards and controls; compact layouts keep the animation inside the existing direction indicator. Competitive setup now follows Choose mode, Set Entry, Invite All Match Players, then Approve Entry in VisaUSD. The Room Admin confirms the human/CPU roster before approval; changing a reserved pregame roster waits for confirmed refunds before reopening invitations. Classic remains wallet-free. The green turn arrow waits beside the current player and travels only when the turn advances, in the actual direction including Reverse. Selected private-hand cards have room to rise without top clipping in TV companion mode.

The [**51-page Bishiki Draw Player Manual**](https://raw.githubusercontent.com/sacs2cd-web/dualscan-os/main/docs/downloads/Bishiki-Draw-Player-Manual.pdf?v=0.4.10-d2960b94102b) includes current Mobile View and TV View app screenshots, card rules, result overlay and Leave Room controls, horizontal hand scrolling, Music/Effects/Bass Boost sliders and complete App/TV settings, Gaming Credits linking/approval/activity, CPU practice and Draw Groups. Settings → **OPEN PLAYER MANUAL** opens the PDF inside Draw with a native **Close** control, verified online source and offline bundled fallback. Version 0.4.10 explains the green arrow waiting beside the current player and gliding only on turn changes, Reverse and skip direction, the four ordered Competitive setup steps and safe Change Match Players recovery. Classic remains wallet-free. Verified PDF SHA-256: `d2960b94102b7a96cba3432a0ffd4da1516b08268fafeb3ed84c6ca2d17cb6ed`.

The signed standalone apps have automated/native emulator verification, including a genuine co-installed wallet/CPU match. Physical Samsung/HDMI and multi-phone acceptance remain device checks. The fresh Smart Switch image is now included; standalone APK verification does not establish the versions or behavior restored from its encrypted payload.

## Inside the OS

The page tour follows **Desktop → App library → USPS Postal Cash™ → Biometric unlock → VisaUSD™ Wallet → Retail Code → Scan & Pay → VisaUSD Gaming Credits → Community Manual → Wallpaper Library**. Select a step or use the previous/next controls; screenshots can be enlarged.

| App or feature | What it provides |
| --- | --- |
| USPS Money | Local wallet UI, PIN and optional Android biometric unlock, Retail Code, Typelocker scanning and background customization. |
| VisaUSD™ | Local wallet, fresh biometric confirmation before Pay → Send, Gaming Credits NFC tap transfer, and the built-in 59-page U.S. Gamer Community Manual. |
| Bishiki Draw! — standalone APK | Four-seat private-phone card game, optional public TV, named CPU practice, Gaming Credits and saved Draw Groups. |
| USPS® Wallet | The separate wallet application shown in the supplied screenshots, with its own wallet overview and scan/receive/send UI. |
| USPS Banking | The separately identified banking launcher; its services and accounts retain their own requirements. |
| Typelocker | Gmail/Outlook entries and ecosystem code handling. **Cypher** is the recovery format; **Sypher** is the ordinary in-app URL format. |
| Dualscan™ Chat | The supplied Briar-based messaging application, with its separate GPL source and license requirements. |
| Dualscan LDAC Activator | A guide/settings shortcut for compatible Bluetooth audio; separate from Diamond’s USB DAC output. |
| Diamond™ Player | Offline playback of supported encrypted music, video and photos directly from selected phone or USB folders. |
| Dualscan Share Lite — separate APK | Standalone 1.1.1 is available in the OEM app folder for encrypted media/document exchange. |
| Dualscan Art Collection | **191 supplied artwork files**, separate from the restore payload. Transfer desired images to the device, then use Gallery to set a compatible image as home or lock-screen wallpaper. |

Apple Music, Suno, Amazon Music, ChatGPT, Gemini, UNO, Samsung and other third-party applications shown in the reference setup retain their own licenses, accounts, subscriptions and terms.

### Diamond Player and USB audio

The standalone OEM folder retains [Diamond Player 1.4.3](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/USTFD%20USPS%20CRADA%20APPS%20Oct%202026/Diamond-Player-1.4.3.apk), with automatic Samsung DeX TV display mode and a manual display-mode control. Its availability as a standalone APK does not establish a restored version inside the encrypted backup.

The current standalone Diamond Player uses an independent native PCM engine. When a supported USB DAC is selected on Android 14+, it requests the exact PCM encoding, sample rate, channel mask and Android `BIT_PERFECT` mixer behavior. The app only shows the bit-perfect indicator while its route and format checks are active. Ordinary internal-device audio routes remain available.

The standalone offline player is separate from the earlier Tidal WebView/Decent experiment. The app’s route checks do not constitute an independent physical DAC digital-output measurement. See [Android’s preferred mixer specification](https://source.android.com/docs/core/audio/preferred-mixer-attr).

### Share Lite file exchange

Install [Dualscan Share Lite 1.1.1](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/USTFD%20USPS%20CRADA%20APPS%20Oct%202026/Dualscan-Share-Lite-1.1.1.apk) from the separate OEM app folder when needed. Companion APK filenames and standalone versions do not establish the versions inside the encrypted Smart Switch payload.

Create encrypted `.diamond` files from accessible local music, video, photos and documents. Each original is preserved as a separate encrypted container, keeping the collection’s folder structure. Only encrypted files are copied to the destination; completed copies are read back and verified by size and SHA-256.

Use an optional password for private recipient access. Password-free mode supports offline interchange among compatible Dualscan apps through their shared application key; it is not user-exclusive access control. Supported media plays in Diamond without public loose-file extraction. Documents can be carried encrypted even when the player cannot render their format.

Share personal collections, artwork, albums and educational material only when you have the necessary rights. Encryption grants no distribution rights. Commercial use of Dualscan OS requires separate written permission from Dualscan LLC.

**Upcoming OEM device:** integrated app and PWA sharing is planned for the forthcoming OEM device. The current **Lite** release excludes APK/application packages, installed-app inventories and private app data.

## Non-commercial use and redistribution

The [Dualscan LLC Non-Commercial License](LICENSE) permits worldwide non-commercial use, customization and free redistribution of the covered Dualscan OS and Wallet Manager materials.

**Commercial use and distribution require a separate written commercial license from Dualscan LLC.** This includes distribution on or with any commercial portable storage product or commercial computer product, even if the software is included at no extra charge. [Request a commercial license](mailto:sa.cs2cd@gmail.com?subject=Dualscan%20OS%20commercial%20license).

Redistributed OS images must preserve the protected components, their operation and the five designated dock positions in [CORE_OEM_COMPONENTS.md](CORE_OEM_COMPONENTS.md). Include the license and attribution notices, identify derivatives and disclose modifications. Third-party components retain their own terms. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

### Encryption when exporting a derivative

| Intended distribution | Smart Switch export choice |
| --- | --- |
| Public derivative | Disable Samsung Account encryption; choose **No encryption**. |
| Private handoff | Choose **Password** and share that password separately with intended recipients. |
| Private derivative for a particular Samsung Account | Use **Samsung Account encryption** only when restore is intended for that account. |

Menu labels vary by Smart Switch version. Select the option before creating the derivative backup. Changing a download’s name does not convert existing encryption.

## Distribution integrity

The October 26 Smart Switch restore folder, timestamp `1792990163950`, is preserved **as supplied** and replaces the previous image. The companion OEM folder contains 14 APK installers, including USPS Postal Cash 1.0.3, VisaUSD 1.0.17, Bishiki Draw 0.4.10, Diamond Player 1.4.3 and Share Lite 1.1.1, plus the Postal Cash and PoS verification metadata and checksums. All other USPS installers are retained. The `Source Backup` folder is excluded from this release. Companion artwork and the original restoration video are retained. The player manual is a separate document under `docs/downloads/`, outside the release payload counts below:

| Release material | Files | Exact bytes | Use |
| --- | ---: | ---: | --- |
| `SmartSwitchBackup2/` | 258 | 1,501,092,249 | Copy intact to the USB-C drive root for Smart Switch restore. |
| `USTFD USPS CRADA APPS Oct 2026/` | 18 | 516,448,078 | Separate standalone APKs and release metadata. |
| `Dualscan Art Collection/` | 191 | 560,264,205 | Companion artwork files. |
| Original restoration demo video | 1 | 19,365,643 | Watch the supplied restoration instructions. |
| **Complete release** | **468** | **2,597,170,175** | Approximately **2.60 GB**, before GitHub archive overhead. |

[RELEASE_SHA256.json](RELEASE_SHA256.json) records the exact byte count and SHA-256 of every supplied release file. [BACKUP_SHA256.json](BACKUP_SHA256.json) retains the restore-folder and video inventory. From the extracted repository, run:

```sh
python3 verify-backup.py
```

To verify an extraction stored elsewhere:

```sh
python3 verify-backup.py --root "/path/to/dualscan-os-main"
```

The verifier uses `RELEASE_SHA256.json` when available, checking all three folders, the original video, file counts, total bytes and file hashes. It rejects missing, unexpected or changed payloads and unsafe paths. Older extractions with only `BACKUP_SHA256.json` retain the restore-folder and video verification workflow.

Large original files use Git LFS. This repository must include LFS objects in generated archives so **Code → Download ZIP** contains the actual files. For a Git checkout, install Git LFS and run `git lfs pull`. A download containing text LFS pointers fails the verifier with a file-specific recovery hint and is not a complete release.

The supplied Smart Switch restore timestamp is `1792990163950`; original encrypted metadata and category files are retained without conversion. The byte counts above describe the distributed files, not Smart Switch’s reported logical restore size. Companion OEM APKs are separate from this payload, and their standalone versions are not evidence of versions inside encrypted backup files. A receiving-device restore and physical USB DAC qualification have not been performed as part of this publication. See [manifests/reference-backup-audit.json](manifests/reference-backup-audit.json).

## Project files

- [LICENSE](LICENSE) — Dualscan LLC Non-Commercial License.
- [CORE_OEM_COMPONENTS.md](CORE_OEM_COMPONENTS.md) — protected packages, services, settings contracts and dock positions.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [legal/](legal/) — component-specific rights and retained notices.
- [RESTORE.md](RESTORE.md) — USB-C restore and derivative encryption guide.
- [docs/](docs/) — portable static project page and screenshot tour.
- [RELEASE_SHA256.json](RELEASE_SHA256.json), [BACKUP_SHA256.json](BACKUP_SHA256.json) and [verify-backup.py](verify-backup.py) — full-stack and restore integrity records.
- `SmartSwitchBackup2/` — intact source restore folder; no prebuilt restore ZIP.
- `USTFD USPS CRADA APPS Oct 2026/` — separate OEM APK installers and release metadata.
- `Dualscan Art Collection/` — separate companion artwork.

Copyright © 2026 Dualscan LLC. All rights reserved, subject to the applicable component licenses.

## USPS® Wallet Android source

The [USPS® Wallet source archive](sources/usps-wallet/SOURCE-NOTES.md) covers `0.48.28-noqr-walletmode-qr-large` (build 192), with the Trust Wallet send deeplink handler. The [OEM installer](USTFD%20USPS%20CRADA%20APPS%20Oct%202026/USPS-Wallet-USTFD-All_Rights_Reserved.apk) is `0.48.27-noqr-walletmode-biometric` (build 191).

## USPS Postal Cash™ 1.0.3 standalone wallet

[Download the signed Android APK](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/USTFD%20USPS%20CRADA%20APPS%20Oct%202026/USPS-Postal-Cash-1.0.3.apk) · [SHA-256 checksum](USTFD%20USPS%20CRADA%20APPS%20Oct%202026/USPS-Postal-Cash-1.0.3.apk.sha256) · [APK manifest](USTFD%20USPS%20CRADA%20APPS%20Oct%202026/USPS-Postal-Cash-1.0.3.manifest.json)

This standalone Polygon wallet supports Postal Cash™ (USD, 18 decimals) and native USDC (6 decimals), with POL used only for network fees. The app adds no send fee. It includes PIN/passkey controls, Digital Debit® Retail Code, local background images, card transparency, and currency/language settings. Screenshots, including private-code screens, are allowed in this build. The signed package is `com.dualscan.usps.postalcash`, version 1.0.3, build 4.

The standalone OEM installer is retained alongside the October 26 `SmartSwitchBackup2` replacement. Its encrypted Postal Cash version has not been verified against this APK. Wallet source archives and signing keys are not included in this public release.

## VisaUSD™ PoS™ 1.0.2 checkout terminal

The standalone VisaUSD PoS Android app is included in `USTFD USPS CRADA APPS Oct 2026/VisaUSD-PoS-1.0.2.apk`. It adds a customer-facing USDC payment Gate on Solana and Polygon with a separately configured merchant vault. The standalone companion APK remains available separately; its version does not establish the version restored from an encrypted Smart Switch payload.

- [Solutions, payment fees and customer guardrails](https://dualscan.cloud/pos/)
- [Public APK release, checksum and administrator manuals](https://github.com/sacs2cd-web/dualscan-os/releases/tag/visausd-pos-v1.0.2)
- [Open the PDF administrator manual](https://dualscan.cloud/downloads/VisaUSD-PoS-Administrator-Setup-Manual-1.0.pdf)
- [Download the editable Word manual](https://dualscan.cloud/downloads/VisaUSD-PoS-Administrator-Setup-Manual-1.0.docx)

The PoS accepts supported native USDC only. At 3 USDC or more per intake, 0.50 USDC is deducted; below 3 USDC there is no USDC service fee. Network gas is separate. Eligible direct mistaken SOL/POL payments outside an explicit admin funding window are returned less 20% and outgoing network costs; exclusions and held states are explained in the manual. Enable forwarding for each offered network and keep the app foregrounded and unlocked. Funded merchant acceptance testing is required before live deployment.

VisaUSD™ and VisaUSD PoS™ are trademarks of Dualscan LLC. Website retail/device scenes are illustrative concepts; third-party wallet marks identify documented network support, not partnership or funded interoperability testing.
