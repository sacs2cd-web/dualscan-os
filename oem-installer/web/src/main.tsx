import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import { checkBrowser, CompatibilityError, connectDevice } from "./adb";
import type { CompatibilityReport, ConnectedDevice } from "./adb";
import { AppDetails, Console, Dialog, History, Integrity, SmartSwitch } from "./components";
import {
  errorMessage, formatBytes, loadCatalog, readHistory, recordAttempt, saveHistory, stopRuntime, verifyMedia,
} from "./runtime";
import type { Application, Attempt, IntegrityResult, LogEntry, ReleaseCatalog } from "./types";
import logo from "./assets/dualscan.png";
import "./styles.css";

type Action = "connect" | "disconnect" | "inspect" | "deploy" | "verify" | "shutdown";
type Utility = "media" | "history" | "restore";
type ReviewEntry = { app: Application; report: CompatibilityReport };
type Overlay =
  | { kind: "app"; app: Application }
  | { kind: "review"; entries: ReviewEntry[]; device: ConnectedDevice }
  | { kind: "shutdown" };
type Transfer = { name: string; index: number; count: number; sent: number; total: number };

function deviceName(device: ConnectedDevice): string {
  const { model, manufacturer } = device.info;
  return model.toLowerCase().startsWith(manufacturer.toLowerCase()) ? model : `${manufacturer} ${model}`.trim();
}

function Installer() {
  const [catalog, setCatalog] = useState<ReleaseCatalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [catalogRequest, setCatalogRequest] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [device, setDevice] = useState<ConnectedDevice | null>(null);
  const liveDevice = useRef<ConnectedDevice | null>(null);
  const [deviceError, setDeviceError] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [reports, setReports] = useState<Map<string, CompatibilityReport>>(new Map());
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [utility, setUtility] = useState<Utility | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);
  const [integrityError, setIntegrityError] = useState("");
  const [history, setHistory] = useState(readHistory);
  const historyRef = useRef(history);
  const [historyVolatile, setHistoryVolatile] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: 0, time: "", message: "Loading the trusted USB release…", level: "info" },
  ]);
  const logId = useRef(0);
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [closed, setClosed] = useState(false);

  const apps = catalog?.applications ?? [];
  const chosen = apps.filter(app => selected.has(app.id));
  const allSelected = apps.length > 0 && chosen.length === apps.length;
  const browserIssue = checkBrowser();

  function log(message: string, level: LogEntry["level"] = "info") {
    const entry = { id: ++logId.current, time: new Date().toLocaleTimeString(), message, level };
    setLogs(previous => [...previous.slice(-79), entry]);
  }

  useEffect(() => {
    const loader = new AbortController();
    loadCatalog(loader.signal).then(value => {
      if (loader.signal.aborted) return;
      setCatalog(value);
      log(`${value.applications.length} verified applications available.`, "success");
      log("Waiting for device authorization…");
    }).catch(error => {
      if (loader.signal.aborted) return;
      const message = errorMessage(error);
      setCatalogError(message);
      log(`Could not load the trusted application catalog. ${message}`, "warning");
    });
    return () => loader.abort();
  }, [catalogRequest]);

  function clearDevice(expected: ConnectedDevice) {
    if (liveDevice.current !== expected) return false;
    liveDevice.current = null;
    setDevice(null);
    setReports(new Map());
    return true;
  }

  async function connect() {
    setAction("connect");
    setAuthorizing(false);
    setDeviceError("");
    try {
      const connection = await connectDevice({
        onAuthorizing: () => {
          setAuthorizing(true);
          log("Approve the USB debugging prompt on your Android device if it appears.");
        },
      });
      liveDevice.current = connection;
      setDevice(connection);
      const { sdk, androidVersion } = connection.info;
      log(`${deviceName(connection)} authorized · Android ${androidVersion} (SDK ${sdk}).`, "success");
      const disconnected = () => {
        if (!clearDevice(connection)) return;
        abort.current?.abort();
        setOverlay(current => current?.kind === "review" ? null : current);
        log("The Android device disconnected.", "warning");
      };
      void connection.disconnected.then(disconnected, disconnected);
    } catch (error) {
      const message = errorMessage(error);
      setDeviceError(message);
      log(message, "warning");
    } finally {
      setAction(null);
    }
  }

  async function disconnect() {
    if (!device) return;
    setAction("disconnect");
    clearDevice(device);
    try {
      await device.close();
      log("USB device disconnected.");
    } catch (error) {
      log(`Could not close the USB connection cleanly. ${errorMessage(error)}`, "warning");
    } finally {
      setAction(null);
    }
  }

  async function inspect(requested: Application[], review: boolean) {
    if (!device || !requested.length) return;
    setAction("inspect");
    setDeviceError("");
    setOverlay(null);
    try {
      const result = await device.inspect(requested);
      if (liveDevice.current !== device) return;
      const byId = new Map(result.map(report => [report.appId, report]));
      setReports(current => new Map([...current, ...byId]));
      log(`Compatibility checked for ${result.length} ${result.length === 1 ? "application" : "applications"}.`);
      if (review) {
        const entries = requested.map(app => {
          const report = byId.get(app.id);
          if (!report) throw new Error(`Compatibility information is unavailable for ${app.name}.`);
          return { app, report };
        });
        setOverlay({ kind: "review", entries, device });
      }
    } catch (error) {
      const message = errorMessage(error);
      setDeviceError(message);
      log(`Compatibility check failed. ${message}`, "warning");
    } finally {
      setAction(null);
    }
  }

  function remember(app: Application, target: ConnectedDevice, outcome: Attempt["outcome"], detail = "") {
    const previous = historyVolatile ? historyRef.current : readHistory();
    const next = recordAttempt(previous, {
      at: new Date().toISOString(),
      app: app.name,
      version: app.versionName || app.versionCode,
      device: deviceName(target),
      outcome,
      detail,
    });
    historyRef.current = next;
    setHistory(next);
    setHistoryVolatile(!saveHistory(next));
  }

  async function deploy(review: Extract<Overlay, { kind: "review" }>) {
    const target = review.device;
    if (liveDevice.current !== target) return;
    setOverlay(null);
    setAction("deploy");
    setCanceling(false);
    const controller = new AbortController();
    abort.current = controller;
    const { signal } = controller;
    const readyCount = review.entries.filter(entry => entry.report.compatible).length;
    let index = 0;
    let installed = 0;
    let failed = 0;
    let skipped = 0;
    let canceled = 0;

    try {
      log(`Deployment confirmed for ${deviceName(target)}.`);
      for (const { app, report } of review.entries) {
        if (!report.compatible) {
          const reason = report.reasons.join(" ");
          remember(app, target, "Skipped", reason);
          log(`Skipped ${app.name}. ${reason}`, "warning");
          skipped++;
          continue;
        }
        if (signal.aborted) {
          remember(app, target, "Canceled", "Deployment stopped before this application.");
          canceled++;
          continue;
        }
        const position = ++index;
        const size = app.files.reduce((bytes, file) => bytes + file.size, 0);
        setTransfer({ name: app.name, index: position, count: readyCount, sent: 0, total: size });
        log(`Installing ${app.name}…`);
        try {
          await target.install(app, {
            confirmed: true,
            signal,
            onProgress: (sent, total) => setTransfer({ name: app.name, index: position, count: readyCount, sent, total }),
          });
          remember(app, target, "Installed");
          setReports(current => liveDevice.current === target
            ? new Map(current).set(app.id, { ...report, installedVersionCode: app.versionCode })
            : current);
          log(`Installed ${app.name}.`, "success");
          installed++;
        } catch (error) {
          const message = errorMessage(error);
          if (error instanceof CompatibilityError) {
            remember(app, target, "Skipped", message);
            setReports(current => liveDevice.current === target ? new Map(current).set(app.id, error.report) : current);
            log(`Skipped ${app.name}. ${message}`, "warning");
            skipped++;
            continue;
          }
          if (signal.aborted) {
            remember(app, target, "Canceled", message);
            log(`${app.name}: ${message}`, "warning");
            canceled++;
            continue;
          }
          remember(app, target, "Failed", message);
          log(`${app.name} failed. ${message}`, "warning");
          failed++;
        }
      }
      const summary = [
        `${installed} installed`, `${skipped} skipped`, `${failed} failed`,
        ...(canceled ? [`${canceled} canceled`] : []),
      ];
      log(`Deployment finished · ${summary.join(" · ")}.`, failed || canceled ? "warning" : "success");
    } finally {
      abort.current = null;
      setTransfer(null);
      setCanceling(false);
      setAction(null);
    }
  }

  async function verify() {
    setAction("verify");
    setIntegrity(null);
    setIntegrityError("");
    log("Checking USB media integrity…");
    try {
      const result = await verifyMedia();
      setIntegrity(result);
      log(`Media check finished · ${result.checked} of ${result.total} files verified.`, result.errors.length ? "warning" : "success");
    } catch (error) {
      const message = errorMessage(error);
      setIntegrityError(message);
      log(`USB media verification failed. ${message}`, "warning");
    } finally {
      setAction(null);
    }
  }

  async function shutdown() {
    setOverlay(null);
    setAction("shutdown");
    if (device) {
      clearDevice(device);
      try {
        await device.close();
      } catch (error) {
        log(`USB connection closed with a diagnostic. ${errorMessage(error)}`, "warning");
      }
    }
    try {
      await stopRuntime();
      setClosed(true);
      log("The local installer stopped.", "success");
    } catch (error) {
      const message = errorMessage(error);
      setDeviceError(message);
      log(`Could not stop the local installer. ${message}`, "warning");
    } finally {
      setAction(null);
    }
  }

  function toggleApp(id: string) {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const blocked = closed || action !== null;
  const deviceStatus = device
    ? deviceName(device)
    : action === "connect"
      ? authorizing ? "Waiting for Android authorization" : "Waiting for device selection"
      : "Awaiting USB connection";

  return (
    <main className="screen">
      <header className="masthead">
        <div className="brand">
          <div className="brand__mark"><img src={logo} alt="" width="1024" height="1024" /></div>
          <div>
            <h1>Dualscan™ OS</h1>
            <p>Android OEM Stack</p>
          </div>
        </div>
        <div className="edition">
          <span>USB-C Media Edition</span>
          <span>Complete Offline Edition</span>
          <span className="edition__version">{catalog ? `v${catalog.release}` : "Offline Installer"}</span>
        </div>
      </header>

      {closed ? (
        <section className="panel closed" role="status">
          <h2>Installer stopped</h2>
          <p>Wait for the launcher to exit, then eject the Dualscan USB drive using your computer’s eject control.</p>
        </section>
      ) : (
        <>
          <section className="panel device" aria-labelledby="device-title">
            <div className="device__main">
              <div>
                <h2 id="device-title">Android Device Manager</h2>
                <p className="device__status" role="status"><span className={`status-light${device ? " status-light--ready" : ""}`} />{deviceStatus}</p>
              </div>
              {device ? (
                <button className="button" type="button" onClick={() => void disconnect()} disabled={blocked}>Disconnect device</button>
              ) : (
                <button className="button button--primary device__connect" type="button" onClick={() => void connect()} disabled={blocked || Boolean(browserIssue)}>
                  {action === "connect" ? "Connecting…" : "Connect device"}
                </button>
              )}
            </div>
            {device && (
              <div className="device__details">
                <p>Android {device.info.androidVersion} · SDK {device.info.sdk} · {device.info.abis.join(", ") || "ABI unavailable"} · {formatBytes(device.info.freeBytes)} free</p>
                <button className="button button--small" type="button" onClick={() => void inspect(apps, false)} disabled={blocked || !apps.length}>
                  {action === "inspect" ? "Checking…" : "Check compatibility"}
                </button>
              </div>
            )}
            {browserIssue && <p className="status-error" role="alert">{browserIssue}</p>}
            {deviceError && <p className="status-error" role="alert">{deviceError}</p>}
            <details className="connection-help">
              <summary>{device ? "Device details" : "USB setup help"}</summary>
              {device
                ? <p>Device serial <code>{device.info.serial}</code></p>
                : <p>Use Chrome on the computer with the Dualscan USB-C drive attached. Connect the Android phone to that computer with a USB data cable. Unlock the phone, enable USB debugging in Developer options, and approve the debugging prompt on the phone. Stop any background ADB server that already holds the USB connection.</p>}
            </details>
          </section>

          <section className="library" aria-labelledby="library-title">
            <div className="section-top">
              <h2 id="library-title">OEM Application Stack</h2>
              <button className="button button--small" type="button" disabled={blocked || !apps.length} onClick={() => setSelected(allSelected ? new Set() : new Set(apps.map(app => app.id)))}>
                {allSelected ? "Clear selection" : "Select all"}
              </button>
            </div>
            {catalogError ? (
              <div className="panel empty-state">
                <p role="alert">The trusted application catalog could not be loaded. {catalogError}</p>
                <button className="button" type="button" onClick={() => {
                  setCatalogError("");
                  setCatalogRequest(current => current + 1);
                }}>Retry catalog</button>
              </div>
            ) : !catalog ? (
              <p className="panel empty-state" role="status">Loading verified applications…</p>
            ) : (
              <ul className="app-grid">
                {apps.map(app => {
                  const report = reports.get(app.id);
                  const isSelected = selected.has(app.id);
                  return (
                    <li className={`app-card${isSelected ? " app-card--selected" : ""}`} key={app.id}>
                      <label className="app-card__select">
                        <input type="checkbox" checked={isSelected} onChange={() => toggleApp(app.id)} disabled={blocked} />
                        <span>
                          <span className="app-card__name">{app.name}</span>
                          {report && <small className={report.compatible ? "status-good" : "status-error"}>{report.compatible ? "Compatible" : "Incompatible"}</small>}
                        </span>
                      </label>
                      <button className="app-card__detail" type="button" title={`Details for ${app.name}`} aria-label={`Details for ${app.name}`} disabled={blocked} onClick={() => setOverlay({ kind: "app", app })}><span aria-hidden="true">›</span></button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="deployment">
              <div className="deployment__summary">
                <p role="status">{chosen.length} / {apps.length} selected</p>
                {chosen.length > 0 && !device && <p>Connect an Android device to deploy.</p>}
              </div>
              <button className="button button--primary" type="button" disabled={blocked || !device || !chosen.length} onClick={() => void inspect(chosen, true)}>
                {action === "inspect" ? "Checking compatibility…" : "Deploy OEM stack"}
              </button>
            </div>
            {action === "deploy" && (
              <section className="panel transfer" aria-label="Deployment progress">
                <div className="transfer__top">
                  <div role="status">
                    <h3>{transfer ? transfer.name : "Starting deployment…"}</h3>
                    {transfer && <p className="muted">Application {transfer.index} of {transfer.count} · {formatBytes(transfer.sent)} / {formatBytes(transfer.total)}</p>}
                  </div>
                  <button className="button button--small" type="button" disabled={canceling} onClick={() => {
                    setCanceling(true);
                    abort.current?.abort();
                  }}>{canceling ? "Stopping…" : "Stop deployment"}</button>
                </div>
                {transfer && <progress aria-label="Application transfer" max={transfer.total} value={transfer.sent} />}
              </section>
            )}
          </section>
        </>
      )}

      <Console logs={logs} />

      {!closed && (
        <section className="utilities" aria-label="Installer utilities">
          <div className="utility-controls">
            <div className="utility-links">
              <button type="button" aria-expanded={utility === "media"} onClick={() => setUtility(utility === "media" ? null : "media")}>USB media</button>
              <button type="button" aria-expanded={utility === "history"} onClick={() => setUtility(utility === "history" ? null : "history")}>Installation history</button>
              <button type="button" aria-expanded={utility === "restore"} onClick={() => setUtility(utility === "restore" ? null : "restore")}>Samsung Smart Switch</button>
            </div>
            <button className="button button--small" type="button" disabled={blocked} onClick={() => setOverlay({ kind: "shutdown" })}>Stop installer</button>
          </div>
          {utility && (
            <div className="panel utility-panel">
              {utility === "media" && <Integrity result={integrity} error={integrityError} busy={action === "verify"} disabled={blocked} onVerify={() => void verify()} />}
              {utility === "history" && <History attempts={history} volatile={historyVolatile} />}
              {utility === "restore" && <SmartSwitch />}
            </div>
          )}
        </section>
      )}

      <footer>
        <span>Dualscan™ OS Android OEM Stack</span>
        <span>© 2026 Dualscan LLC. All rights reserved.</span>
      </footer>

      {overlay?.kind === "app" && (
        <Dialog title={overlay.app.name} onClose={() => setOverlay(null)}>
          <AppDetails app={overlay.app}>
            {reports.get(overlay.app.id)?.reasons.map(reason => <p className="status-error" key={reason}>{reason}</p>)}
            {!device && <p className="muted">Connect a device to check compatibility and install this application.</p>}
            <div className="dialog__actions">
              <button className="button button--primary" type="button" disabled={!device || blocked} onClick={() => void inspect([overlay.app], true)}>Review installation</button>
            </div>
          </AppDetails>
        </Dialog>
      )}

      {overlay?.kind === "review" && (
        <Dialog title="Review deployment" onClose={() => setOverlay(null)}>
          <p className="muted">Approve installation of the compatible applications on <strong>{deviceName(overlay.device)}</strong>.</p>
          <ul className="review-list">
            {overlay.entries.map(({ app, report }) => (
              <li key={app.id}>
                <div><strong>{app.name}</strong><small>{app.packageName} · Build {app.versionCode}</small></div>
                <div className={report.compatible ? "status-good" : "status-error"}>
                  {report.compatible ? report.installedVersionCode ? "Existing app" : "Ready to install" : "Will be skipped"}
                  {report.installedVersionCode && <small>Installed build {report.installedVersionCode}</small>}
                  {report.reasons.map(reason => <small key={reason}>{reason}</small>)}
                </div>
              </li>
            ))}
          </ul>
          <div className="dialog__actions">
            <button className="button button--primary" type="button" disabled={!overlay.entries.some(entry => entry.report.compatible)} onClick={() => void deploy(overlay)}>Confirm installation</button>
          </div>
        </Dialog>
      )}

      {overlay?.kind === "shutdown" && (
        <Dialog title="Stop the offline installer?" onClose={() => setOverlay(null)}>
          <p className="muted">The installer will disconnect the Android device and stop serving files from the USB drive. You can eject the drive after the launcher exits.</p>
          <div className="dialog__actions"><button className="button button--primary" type="button" onClick={() => void shutdown()}>Stop installer</button></div>
        </Dialog>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Installer />);
