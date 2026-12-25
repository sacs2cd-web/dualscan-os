# Digital Debit® Wallet Manager

**For Use With Dualscan™ USB-C Media**

Standalone HTML edition · December 25, 2026

[Download the Wallet Manager ZIP](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/wallet-manager/Dualscan-Wallet-Manager-2026-12-25.zip) · [License](LICENSE) · [Checksums](SHA256SUMS)

The app opens locally from your drive. The ZIP contains the viewer, instructions, license and checksums. It contains no account or backup files.

## Open a backup

1. Extract the ZIP on your computer. Verify the files using the instructions below.
2. Place `00 - Open Wallet Manager.html` at the top level of your Dualscan™ USB-C drive, beside your encrypted `.db` backups. Keep the drive’s original name and the HTML filename. Keep a separate copy of your backups.
3. Open the local HTML in a current desktop version of Chrome or Edge. Choose **Open existing .db file backup** and then **Select USB-C drive**.
4. Choose the drive itself and allow read access. The browser dims individual files while it asks for a folder. Back in Wallet Manager, click the desired `.db` filename and enter its original password.
5. Compare the displayed addresses against your own trusted records before use.

For a new backup, choose **Full Local Backup**, then **Save to USB-C**. Allow write access to the intended drive and wait for verification. The folder check uses the drive name and the HTML file. It cannot authenticate the physical device.

## Verify the download

The SHA-256 of `00 - Open Wallet Manager.html` is

```text
595eab8ffb83e40ee226ca9dc9f4a149ed367a1eb27d5d4b38b083fb4166a331
```

From the extracted folder, run `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux. On Windows, use PowerShell `Get-FileHash -Algorithm SHA256 -LiteralPath '.\00 - Open Wallet Manager.html'` and compare the result with the value above.

Use a trusted, private device. Keep passwords, recovery words and backups private. Never submit them to a public issue or support request.

## Distribution

The [Dualscan LLC Non-Commercial License](LICENSE) applies to this release. Commercial use or distribution, including bundling on portable storage or computer products, requires a separate written license from Dualscan LLC. [Request a commercial license](mailto:sa.cs2cd@gmail.com?subject=Dualscan%20Wallet%20Manager%20licensing).

The HTML retains its third-party notices, including the MIT licenses and the SIL Open Font License 1.1 for DM Sans. Those components retain their respective terms.
