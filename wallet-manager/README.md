# Digital Debit® Wallet Manager

**For Use With Dualscan™ USB-C Media**

Standalone HTML edition · December 25, 2026

[Download the Wallet Manager ZIP](https://github.com/sacs2cd-web/dualscan-os/raw/refs/heads/main/wallet-manager/Dualscan-Wallet-Manager-2026-12-25.zip) · [License](LICENSE) · [Checksums](SHA256SUMS)

The app opens locally from your drive. The ZIP contains the viewer, instructions, license and checksums. It contains no account or backup files.

## Open a backup

1. Extract the ZIP on your computer and verify it using the instructions below.
2. Place `00 - Open Wallet Manager.html` beside your encrypted `.db` backups on the USB-C drive. **Any drive name works.** Keep the original HTML filename. If upgrading, replace only the HTML file. Leave your backups in place and keep a separate copy of them.
3. Open the local HTML in a browser that supports folder access. Choose **Open existing .db file backup** and then **Select USB-C drive**.
4. Choose the folder containing both the HTML and the backup. On Android, open the HTML from Files in Chrome, tap **Use this folder**, and allow read access. The browser may display a storage ID. Individual files can appear dimmed while you choose the folder.
5. Back in Wallet Manager, tap the desired `.db` filename and enter its original password. Compare the displayed addresses with your trusted records before use.

For a new backup, choose **Full Local Backup**, then **Save to USB-C**. Allow write access to the intended folder and wait for verification. The app checks the matching viewer file and reads back the saved backup. It does not identify the physical device or require a particular label.

If the browser cannot grant folder access, try desktop Chrome or Edge. Android folder selection has been tested with simulated file handles. A physical phone restore is still unconfirmed.

## Verify the download

The SHA-256 of `00 - Open Wallet Manager.html` is

```text
27e11a5b14e6024ad9ba17fa7ba88f1d4e7ebe9dd22308d57271829ffc774047
```

From the extracted folder, run `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux. On Windows, use PowerShell `Get-FileHash -Algorithm SHA256 -LiteralPath '.\00 - Open Wallet Manager.html'` and compare the result with the value above.

Use a trusted, private device. Keep passwords, recovery words and backups private. Never submit them to a public issue or support request.

## Distribution

The [Dualscan LLC Non-Commercial License](LICENSE) applies to this release. Commercial use or distribution, including bundling on portable storage or computer products, requires a separate written license from Dualscan LLC. [Request a commercial license](mailto:sa.cs2cd@gmail.com?subject=Dualscan%20Wallet%20Manager%20licensing).

The HTML retains its third-party notices, including the MIT licenses and the SIL Open Font License 1.1 for DM Sans. Those components retain their respective terms.
