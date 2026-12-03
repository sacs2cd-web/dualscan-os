import AppKit
import Darwin

private final class Launcher: NSObject, NSApplicationDelegate {
    private let manifestName = "Dualscan-OS-Android-OEM-Stack-Manifest.json"
    private let volumes = URL(fileURLWithPath: "/Volumes", isDirectory: true)
    private let appParent = Bundle.main.bundleURL.deletingLastPathComponent()
    private let window = NSWindow(
        contentRect: NSRect(x: 0, y: 0, width: 520, height: 270),
        styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false
    )
    private let status = NSTextField(wrappingLabelWithString: "Looking for Dualscan USB media…")
    private let mediaLabel = NSTextField(labelWithString: "")
    private lazy var startButton = NSButton(title: "Start installer", target: self, action: #selector(startOrOpen))
    private lazy var chooseButton = NSButton(title: "Choose USB Folder…", target: self, action: #selector(chooseFolder))
    private lazy var stopButton = NSButton(title: "Stop installer", target: self, action: #selector(stopInstaller))

    private var media: URL?
    private var helper: Process?
    private var readyURL: URL?
    private var stopping = false
    private var quitting = false
    private var chooseAfterStop = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        configureWindow()
        NSApplication.shared.activate(ignoringOtherApps: true)

        let nearby = mediaCandidates([appParent, appParent.appendingPathComponent("DUALSCAN_OS", isDirectory: true)])
        if nearby.count == 1, let candidate = nearby.first {
            start(candidate, automaticallySelected: true)
            return
        }
        let mounts = (try? FileManager.default.contentsOfDirectory(
            at: volumes, includingPropertiesForKeys: nil, options: .skipsHiddenFiles
        )) ?? []
        let mounted = nearby.isEmpty ? mediaCandidates(mounts.map {
            $0.appendingPathComponent("DUALSCAN_OS", isDirectory: true)
        }) : nearby
        if mounted.count == 1, let candidate = mounted.first {
            start(candidate, automaticallySelected: true)
        } else {
            status.stringValue = mounted.isEmpty
                ? "Connect your Dualscan USB drive and choose its DUALSCAN_OS folder."
                : "More than one Dualscan media folder is available. Choose the one you want to use."
            chooseFolder()
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard helper != nil else { return .terminateNow }
        quitting = true
        stopInstaller()
        return .terminateLater
    }

    private func configureWindow() {
        let menu = NSMenu()
        let applicationItem = NSMenuItem()
        let applicationMenu = NSMenu(title: "Dualscan OS")
        applicationMenu.addItem(withTitle: "Quit Dualscan OS", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        menu.addItem(applicationItem)
        applicationItem.submenu = applicationMenu
        NSApplication.shared.mainMenu = menu

        window.title = "Dualscan™ OS USB-C Installer"
        window.isReleasedWhenClosed = false

        let logo = NSImageView()
        logo.image = Bundle.main.url(forResource: "dualscan", withExtension: "png").flatMap(NSImage.init(contentsOf:))
        logo.imageScaling = .scaleProportionallyUpOrDown
        logo.setAccessibilityElement(false)
        logo.widthAnchor.constraint(equalToConstant: 58).isActive = true
        logo.heightAnchor.constraint(equalToConstant: 58).isActive = true

        let title = NSTextField(labelWithString: "Dualscan™ OS")
        title.font = .systemFont(ofSize: 26, weight: .semibold)
        let subtitle = NSTextField(labelWithString: "USB-C Media Edition    •    Android OEM Stack")
        subtitle.textColor = .secondaryLabelColor
        let names = NSStackView(views: [title, subtitle])
        names.orientation = .vertical
        names.alignment = .leading
        names.spacing = 3

        let heading = NSStackView(views: [logo, names])
        heading.alignment = .centerY
        heading.spacing = 15

        status.preferredMaxLayoutWidth = 466
        status.maximumNumberOfLines = 5
        mediaLabel.textColor = .secondaryLabelColor
        mediaLabel.lineBreakMode = .byTruncatingMiddle
        mediaLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        let buttons = NSStackView(views: [startButton, chooseButton, stopButton])
        buttons.spacing = 10
        startButton.keyEquivalent = "\r"
        let body = NSStackView(views: [heading, status, mediaLabel, buttons])
        body.orientation = .vertical
        body.alignment = .leading
        body.spacing = 13
        body.translatesAutoresizingMaskIntoConstraints = false
        if let content = window.contentView {
            content.addSubview(body)
            NSLayoutConstraint.activate([
                body.topAnchor.constraint(equalTo: content.topAnchor, constant: 24),
                body.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 26),
                body.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -26),
                body.bottomAnchor.constraint(lessThanOrEqualTo: content.bottomAnchor, constant: -18),
                status.widthAnchor.constraint(equalTo: body.widthAnchor),
                mediaLabel.widthAnchor.constraint(equalTo: body.widthAnchor),
            ])
        }

        updateControls()
        window.center()
        window.makeKeyAndOrderFront(nil)
    }

    private func mediaCandidates(_ locations: [URL]) -> [URL] {
        var seen = Set<String>()
        return locations.map { $0.resolvingSymlinksInPath().standardizedFileURL }.filter { directory in
            seen.insert(directory.path).inserted && FileManager.default.fileExists(
                atPath: directory.appendingPathComponent(manifestName).path
            )
        }
    }

    @objc private func chooseFolder() {
        guard helper == nil, window.attachedSheet == nil else { return }
        let panel = NSOpenPanel()
        panel.title = "Choose Dualscan USB Folder"
        panel.message = "Select the DUALSCAN_OS folder on your USB drive."
        panel.prompt = "Choose Folder"
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.canCreateDirectories = false
        panel.directoryURL = media ?? volumes
        panel.beginSheetModal(for: window) { [weak self] result in
            guard result == .OK, let self, let directory = panel.url else { return }
            let locations = [directory, directory.appendingPathComponent("DUALSCAN_OS", isDirectory: true)]
            guard let candidate = self.mediaCandidates(locations).first else {
                self.status.stringValue = "The selected folder does not contain Dualscan media. Choose the DUALSCAN_OS folder."
                return
            }
            self.start(candidate)
        }
    }

    @objc private func startOrOpen() {
        if let url = readyURL {
            guard let chrome = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.google.Chrome") else {
                status.stringValue = "Google Chrome is required. Install the desktop browser, then choose Open Chrome."
                return
            }
            NSWorkspace.shared.open([url], withApplicationAt: chrome, configuration: .init()) { [weak self] _, error in
                DispatchQueue.main.async {
                    guard let self, self.readyURL == url else { return }
                    self.status.stringValue = error == nil
                        ? "Installer running in Google Chrome."
                        : "Chrome could not open. Keep this window open and enter \(url.absoluteString) in Chrome."
                }
            }
        } else if let media {
            start(media)
        } else {
            chooseFolder()
        }
    }

    private func start(_ directory: URL, automaticallySelected: Bool = false) {
        guard helper == nil else { return }
        media = directory
        mediaLabel.stringValue = directory.path
        guard let executable = Bundle.main.url(forAuxiliaryExecutable: "dualscan-runtime") else {
            status.stringValue = "The launcher is missing its bundled runtime. Use an intact copy of the Dualscan Mac launcher."
            return
        }

        let process = Process()
        let output = Pipe()
        let errors = Pipe()
        process.executableURL = executable
        process.arguments = ["--media-root", directory.path, "--print-url"]
        process.currentDirectoryURL = URL(fileURLWithPath: "/", isDirectory: true)
        process.standardInput = FileHandle.nullDevice
        process.standardOutput = output
        process.standardError = errors
        do {
            try process.run()
        } catch {
            status.stringValue = "The Dualscan runtime could not start. \(error.localizedDescription)"
            if automaticallySelected { chooseFolder() }
            return
        }

        helper = process
        status.stringValue = "Checking the USB media and starting the installer…"
        updateControls()
        // Close the launcher's copies of the write ends so both readers see EOF on exit.
        try? output.fileHandleForWriting.close()
        try? errors.fileHandleForWriting.close()

        DispatchQueue.global(qos: .utility).async { [weak self] in
            var ready = Data()
            var readLine = false
            while true {
                let bytes = output.fileHandleForReading.availableData
                if bytes.isEmpty { return }
                guard !readLine, ready.count < 512 else { continue }
                ready.append(bytes.prefix(512 - ready.count))
                if let newline = ready.firstIndex(of: 10) {
                    readLine = true
                    let line = String(decoding: ready[..<newline], as: UTF8.self)
                    DispatchQueue.main.async { [weak self] in self?.runtimeReady(process, line: line) }
                }
            }
        }
        DispatchQueue.global(qos: .utility).async { [weak self] in
            var diagnostics = Data()
            while true {
                let bytes = errors.fileHandleForReading.availableData
                if bytes.isEmpty { break }
                diagnostics.append(bytes)
                if diagnostics.count > 4096 { diagnostics.removeFirst(diagnostics.count - 4096) }
            }
            process.waitUntilExit()
            let details = String(decoding: diagnostics, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
            DispatchQueue.main.async { [weak self] in
                self?.runtimeExited(process, diagnostics: details, automaticallySelected: automaticallySelected)
            }
        }

        if automaticallySelected {
            // The system can wait for volume access before the helper can read a manifest.
            // A folder selection gives the user an explicit way to grant access.
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self, weak process] in
                guard let self, let process, self.helper === process, process.isRunning,
                      self.readyURL == nil, !self.stopping else { return }
                self.chooseAfterStop = true
                self.stopInstaller()
            }
        }
    }

    private func runtimeReady(_ process: Process, line: String) {
        guard helper === process, !stopping, process.isRunning,
              let address = URLComponents(string: line), address.scheme == "http", address.host == "127.0.0.1",
              let port = address.port, (1...65535).contains(port), address.path == "/", address.user == nil,
              address.password == nil, address.query == nil, address.fragment == nil, let url = address.url else { return }
        readyURL = url
        if NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.google.Chrome") == nil {
            status.stringValue = "Installer started. Install desktop Google Chrome, then choose Open Chrome."
        } else {
            status.stringValue = "Installer running at \(url.absoluteString). If Chrome does not open, choose Open Chrome."
        }
        updateControls()
    }

    @objc private func stopInstaller() {
        guard let process = helper, !stopping else { return }
        stopping = true
        readyURL = nil
        status.stringValue = "Stopping the installer…"
        updateControls()
        if process.isRunning { process.terminate() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 25) { [weak self, weak process] in
            guard let self, let process, self.helper === process, process.isRunning else { return }
            kill(process.processIdentifier, SIGKILL)
        }
    }

    private func runtimeExited(_ process: Process, diagnostics: String, automaticallySelected: Bool) {
        guard helper === process else { return }
        let failed = !stopping && process.terminationStatus != 0
        helper = nil
        readyURL = nil
        stopping = false
        if quitting {
            NSApplication.shared.reply(toApplicationShouldTerminate: true)
            return
        }

        if chooseAfterStop {
            chooseAfterStop = false
            status.stringValue = "Choose the DUALSCAN_OS folder to allow the installer to read the USB drive."
            updateControls()
            chooseFolder()
            return
        }

        if failed {
            let reason = diagnostics.split(whereSeparator: \.isNewline).last.map(String.init)
            status.stringValue = reason.map { "\(String($0.prefix(350))) Choose USB Folder to retry." }
                ?? "The installer could not start. Choose your Dualscan USB folder and try again."
        } else {
            status.stringValue = "Installer stopped. You can launch it again or eject the USB drive in Finder."
        }
        updateControls()
        if failed && automaticallySelected { chooseFolder() }
    }

    private func updateControls() {
        startButton.title = helper == nil ? "Start installer" : (readyURL == nil ? "Starting…" : "Open Chrome")
        startButton.isEnabled = helper == nil || readyURL != nil
        chooseButton.isEnabled = helper == nil
        stopButton.isEnabled = helper != nil && !stopping
    }
}

let application = NSApplication.shared
private let launcher = Launcher()
application.setActivationPolicy(.regular)
application.delegate = launcher
application.run()
