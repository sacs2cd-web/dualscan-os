import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { Adb, AdbDaemonTransport } from "@yume-chan/adb";
import type { AdbShellProtocolProcess, AdbShellProtocolSubprocessService } from "@yume-chan/adb";
import AdbWebCredentialStore from "@yume-chan/adb-credential-web";
import { AdbDaemonWebUsbDevice, AdbDaemonWebUsbDeviceManager } from "@yume-chan/adb-daemon-webusb";
import { ConcatStringStream, TextDecoderStream } from "@yume-chan/stream-extra";
import { apkBytes, assessCompatibility, CompatibilityError, parseDeviceFeatures } from "./compatibility";
import type { CompatibilityReport, DeviceInfo } from "./compatibility";
import type { ApkFile, Application } from "./types";

export { CompatibilityError } from "./compatibility";
export type { CompatibilityReport, DeviceInfo } from "./compatibility";

interface ConnectOptions {
  signal?: AbortSignal;
  onAuthorizing?: () => void;
}

interface InstallOptions {
  confirmed: true;
  signal?: AbortSignal;
  onProgress?: (transferred: number, total: number) => void;
}

interface ShellResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

const authorizationTimeoutMs = 120_000;
const packageNamePattern = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;
const unsignedInteger = /^\d+$/;

export function checkBrowser(): string | undefined {
  if (!globalThis.isSecureContext || globalThis.location.hostname !== "127.0.0.1" || !AdbDaemonWebUsbDeviceManager.BROWSER) {
    return "Open the local installer in Google Chrome on this computer with WebUSB enabled.";
  }
}

function waitForAuthorization<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
    void task.then(resolve, reject).then(() => signal.removeEventListener("abort", onAbort));
  });
}

function usbError(error: unknown): unknown {
  if (error instanceof AdbDaemonWebUsbDevice.DeviceBusyError) {
    return new Error("The Android USB interface is busy. Close other ADB clients, including Android Studio or another installer tab, then reconnect the device.", { cause: error });
  }
  if (error instanceof DOMException && ["SecurityError", "NetworkError", "NotSupportedError"].includes(error.name)) {
    return new Error("Chrome could not open the Android USB interface. Check the data cable, USB debugging, and the computer's Android USB driver or device permissions.", { cause: error });
  }
  return error;
}

export async function connectDevice(options: ConnectOptions = {}): Promise<ConnectedDevice> {
  const browserError = checkBrowser();
  if (browserError) throw new Error(browserError);
  options.signal?.throwIfAborted();

  // requestDevice must run under the Connect button's transient user activation.
  const manager = AdbDaemonWebUsbDeviceManager.BROWSER!;
  const device = await manager.requestDevice().catch((error: unknown) => { throw usbError(error); });
  if (!device) throw new DOMException("No Android device was selected.", "AbortError");
  options.signal?.throwIfAborted();

  options.onAuthorizing?.();
  const deadline = AbortSignal.timeout(authorizationTimeoutMs);
  const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline;
  let adb: Adb | undefined;
  const attach = async () => {
    const connection = await device.connect();
    try {
      signal.throwIfAborted();
      const transport = await AdbDaemonTransport.authenticate({
        serial: device.serial,
        connection,
        credentialStore: new AdbWebCredentialStore("Dualscan OS"),
      });
      adb = new Adb(transport);
      void adb.disconnected.catch(() => undefined);
      signal.throwIfAborted();
      return await ConnectedDevice.open(adb);
    } catch (error) {
      if (adb) {
        await adb.close().catch(() => undefined);
      } else {
        // On an authorization failure release stream listeners and the USB interface.
        await connection.readable.cancel().catch(() => undefined);
      }
      throw error;
    }
  };

  try {
    return await waitForAuthorization(attach(), signal);
  } catch (error) {
    if (device.raw.opened) void device.raw.close().catch(() => undefined);
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new Error("Android authorization timed out. Unlock the device, accept its USB debugging prompt, and reconnect.");
    }
    throw usbError(error);
  }
}

async function readProcess(process: AdbShellProtocolProcess): Promise<ShellResult> {
  const [stdout, stderr, exitCode] = await Promise.all([
    process.stdout.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream()),
    process.stderr.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream()),
    process.exited,
  ]);
  return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
}

function androidFailure(result: ShellResult): Error {
  const detail = [result.stderr, result.stdout].filter(Boolean).join("\n").slice(0, 1000);
  return new Error(detail || `Android package manager exited with code ${result.exitCode}.`);
}

async function shellText(shell: AdbShellProtocolSubprocessService, args: string[]): Promise<string> {
  const result = await readProcess(await shell.spawn(args));
  if (result.exitCode !== 0) throw androidFailure(result);
  return result.stdout;
}

async function freeStorage(shell: AdbShellProtocolSubprocessService): Promise<number> {
  const output = await shellText(shell, ["df", "-k", "/data"]);
  // Android can report a bind mount such as /data/user/0 for this same filesystem.
  const available = /^\s*\S+\s+\d+\s+\d+\s+(\d+)\s+\d+%\s+\S+/m.exec(output)?.[1];
  if (!available || !unsignedInteger.test(available)) {
    throw new Error("Android did not report available app storage for /data.");
  }
  return Number(available) * 1024;
}

async function androidUser(shell: AdbShellProtocolSubprocessService): Promise<string> {
  const user = await shellText(shell, ["am", "get-current-user"]);
  if (!unsignedInteger.test(user)) throw new Error("Android did not report an active user.");
  return user;
}

async function installedVersion(
  shell: AdbShellProtocolSubprocessService,
  user: string,
  sdk: number,
  packageName: string,
): Promise<string | undefined> {
  if (!packageNamePattern.test(packageName)) throw new Error("Invalid package identifier in the release catalog.");
  if (sdk >= 28) {
    const output = await shellText(shell, ["pm", "list", "packages", "--user", user, "--show-versioncode", packageName]);
    for (const line of output.split("\n")) {
      const entry = /^package:(\S+)\s+versionCode:(\d+)(?:\s|$)/.exec(line);
      if (entry?.[1] === packageName) return entry[2];
    }
    return undefined;
  }

  const packages = await shellText(shell, ["pm", "list", "packages", "--user", user, packageName]);
  if (!packages.split("\n").some((line) => line.trim() === `package:${packageName}`)) return undefined;
  const output = await shellText(shell, ["dumpsys", "package", packageName]);
  const version = /^\s+versionCode=(\d+)(?:\s|$)/m.exec(output)?.[1];
  if (!version) throw new Error(`Android did not report the installed version for ${packageName}.`);
  return version;
}

async function writeApk(
  shell: AdbShellProtocolSubprocessService,
  session: string,
  file: ApkFile,
  index: number,
  options: InstallOptions,
  before: number,
  total: number,
): Promise<void> {
  const transfer = new AbortController();
  const signal = options.signal ? AbortSignal.any([transfer.signal, options.signal]) : transfer.signal;
  const hash = sha256.create();
  const completion: Promise<void>[] = [];
  let process: AdbShellProtocolProcess | undefined;
  const stopProcess = () => { if (process) void Promise.resolve(process.kill()).catch(() => undefined); };
  signal.addEventListener("abort", stopProcess, { once: true });

  try {
    const response = await fetch(`/api/apk/${encodeURIComponent(file.name)}`, { cache: "no-store", redirect: "error", signal });
    if (!response.ok || !response.body) {
      throw new Error(`The runtime could not read and verify ${file.name} (HTTP ${response.status}).`);
    }
    // The staging name is local and numeric. Android reads the actual split ID from the APK.
    process = await shell.spawn(["pm", "install-write", "-S", String(file.size), session, `part-${index}.apk`, "-"]);
    if (signal.aborted) stopProcess();
    completion.push(readProcess(process).then((result) => {
      if (result.exitCode !== 0 || !result.stdout.startsWith("Success: streamed ")) throw androidFailure(result);
    }));
    const reader = response.body.getReader();
    const writer = process.stdin.getWriter();
    const send = async () => {
      let sent = 0;
      try {
        for (;;) {
          signal.throwIfAborted();
          const { done, value } = await reader.read();
          if (done) break;
          if (sent + value.byteLength > file.size) throw new Error(`${file.name} exceeded its verified size.`);
          hash.update(value);
          await writer.write(value);
          sent += value.byteLength;
          options.onProgress?.(before + sent, total);
        }
        if (sent !== file.size || bytesToHex(hash.digest()) !== file.sha256.toLowerCase()) {
          throw new Error(`${file.name} did not match its release checksum after transfer.`);
        }
        // Android reads the exact -S byte count. It can close the socket before a stdin EOF arrives.
      } finally {
        writer.releaseLock();
        reader.releaseLock();
      }
    };
    completion.push(send());
    await Promise.all(completion);
  } catch (error) {
    // Detach fetch and close the ADB socket before the caller abandons the session.
    transfer.abort();
    await Promise.allSettled(completion);
    throw error;
  } finally {
    signal.removeEventListener("abort", stopProcess);
    hash.destroy();
  }
}

export class ConnectedDevice {
  readonly disconnected: Promise<void>;
  #installing = false;
  #closed?: Promise<void>;

  private constructor(
    readonly info: DeviceInfo,
    private readonly adb: Adb,
    private readonly shell: AdbShellProtocolSubprocessService,
    private readonly features: ReadonlyMap<string, number>,
  ) {
    this.disconnected = adb.disconnected.then(() => undefined, () => undefined);
  }

  static async open(adb: Adb): Promise<ConnectedDevice> {
    const shell = adb.subprocess.shellProtocol;
    if (!shell) throw new Error("This device does not provide the ADB shell protocol required for installation. Android 7 or later is required.");
    const [manufacturer, model, androidVersion, sdkText, abiList, freeBytes, features] = await Promise.all([
      adb.getProp("ro.product.manufacturer"),
      adb.getProp("ro.product.model"),
      adb.getProp("ro.build.version.release"),
      adb.getProp("ro.build.version.sdk"),
      adb.getProp("ro.product.cpu.abilist"),
      freeStorage(shell),
      shellText(shell, ["pm", "list", "features"]),
    ]);
    const sdk = Number(sdkText);
    const abis = abiList ? abiList.split(",").filter(Boolean) : [await adb.getProp("ro.product.cpu.abi")].filter(Boolean);
    if (!Number.isSafeInteger(sdk) || sdk < 24 || abis.length === 0) {
      throw new Error("Android did not report a supported SDK and CPU architecture.");
    }
    const info = { manufacturer, model, serial: adb.serial, androidVersion, sdk, abis, freeBytes };
    return new ConnectedDevice(info, adb, shell, parseDeviceFeatures(features));
  }

  close(): Promise<void> {
    return this.#closed ??= this.adb.close();
  }

  async inspect(apps: Application[]): Promise<CompatibilityReport[]> {
    const [freeBytes, user] = await Promise.all([freeStorage(this.shell), androidUser(this.shell)]);
    this.info.freeBytes = freeBytes;
    const reports: CompatibilityReport[] = [];
    for (const app of apps) {
      const installed = await installedVersion(this.shell, user, this.info.sdk, app.packageName);
      reports.push(assessCompatibility(app, this.info, this.features, installed));
    }
    return reports;
  }

  async install(app: Application, options: InstallOptions): Promise<void> {
    if (options.confirmed !== true) throw new Error("Confirm deployment before installing an application.");
    if (this.#installing) throw new Error("An installation is already in progress on this device.");
    this.#installing = true;
    let session: string | undefined;
    try {
      options.signal?.throwIfAborted();
      const total = apkBytes(app);
      if (!Number.isSafeInteger(total) || total <= 0 || app.files.some((file) => !Number.isSafeInteger(file.size) || file.size <= 0)) {
        throw new Error("Invalid APK byte counts in the release catalog.");
      }
      const [freeBytes, user] = await Promise.all([freeStorage(this.shell), androidUser(this.shell)]);
      this.info.freeBytes = freeBytes;
      const installed = await installedVersion(this.shell, user, this.info.sdk, app.packageName);
      const report = assessCompatibility(app, this.info, this.features, installed);
      if (!report.compatible) throw new CompatibilityError(report);

      options.signal?.throwIfAborted();
      const created = await shellText(this.shell, ["pm", "install-create", "-r", "--user", user, "--pkg", app.packageName, "-S", String(total)]);
      session = /^Success: created install session \[(\d+)\]$/m.exec(created)?.[1];
      if (!session) throw new Error(`Android did not create an install session. ${created}`);
      let sent = 0;
      for (const [index, file] of app.files.entries()) {
        options.signal?.throwIfAborted();
        await writeApk(this.shell, session, file, index, options, sent, total);
        sent += file.size;
      }
      options.signal?.throwIfAborted();
      // Once submitted, wait for Android's authoritative commit result even if cancel is pressed.
      const result = await shellText(this.shell, ["pm", "install-commit", session]);
      if (!result.split("\n").includes("Success")) throw new Error(result || "Android did not report a successful installation.");
      session = undefined;
    } finally {
      if (session) await shellText(this.shell, ["pm", "install-abandon", session]).catch(() => undefined);
      this.#installing = false;
    }
  }
}
