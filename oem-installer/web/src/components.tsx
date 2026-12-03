import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import type { Application, Attempt, IntegrityResult, LogEntry } from "./types";
import { formatBytes } from "./runtime";

export function Dialog({ title, onClose, children }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog className="dialog" ref={ref} aria-labelledby={titleId} onCancel={event => {
      event.preventDefault();
      onClose();
    }}>
      <div className="dialog__header">
        <h2 id={titleId}>{title}</h2>
        <button className="button button--quiet" type="button" onClick={onClose} autoFocus>Close</button>
      </div>
      {children}
    </dialog>
  );
}

export function AppDetails({ app, children }: { app: Application; children: ReactNode }) {
  return (
    <>
      <dl className="facts">
        <div><dt>Package ID</dt><dd className="break-text">{app.packageName}</dd></div>
        <div><dt>Version</dt><dd>{app.versionName || "—"} · Build {app.versionCode}</dd></div>
        <div>
          <dt>Android SDK</dt>
          <dd>Minimum {app.minSdk} · Target {app.targetSdk || "Unspecified"}{app.maxSdk ? ` · Maximum ${app.maxSdk}` : ""}</dd>
        </div>
        <div><dt>Supported ABIs</dt><dd>{app.abis.join(", ") || "No native ABI required"}</dd></div>
        <div><dt>Required features</dt><dd>{app.features.join(", ") || "None declared"}</dd></div>
      </dl>
      <details className="file-details">
        <summary>{app.files.length === 1 ? "Verified APK" : `${app.files.length} verified APKs`}</summary>
        {app.files.map(file => (
          <section className="file-details__entry" key={file.name}>
            <strong>{file.name}</strong> · {formatBytes(file.size)}
            <p>SHA-256 <code>{file.sha256}</code></p>
            <p>Signer fingerprints {file.signers.map(signer => <code key={signer}>{signer}</code>)}</p>
          </section>
        ))}
      </details>
      {children}
    </>
  );
}

export function Console({ logs }: { logs: LogEntry[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = ref.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [logs]);
  return (
    <section className="console" aria-labelledby="console-title">
      <h2 id="console-title">Dualscan local deployment console</h2>
      <ol ref={ref} role="log" aria-label="Deployment events" tabIndex={0}>
        {logs.map(log => (
          <li className={`log--${log.level}`} key={log.id}>
            {log.time && <time>{log.time}</time>}
            <span>{log.message}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function History({ attempts, volatile }: { attempts: Attempt[]; volatile: boolean }) {
  if (!attempts.length) {
    return <p className="empty-state">Installation history will appear here after your first deployment.</p>;
  }
  return (
    <>
      <p className="muted">{volatile ? "Browser storage is unavailable. This history lasts for this session." : "Recorded in this browser for the current localhost address."}</p>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Application</th><th>Device</th><th>Result</th><th>Time</th></tr></thead>
          <tbody>
            {attempts.map((attempt, index) => (
              <tr key={`${attempt.at}-${attempt.app}-${index}`}>
                <td>{attempt.app}<small>{attempt.version}</small></td>
                <td>{attempt.device}</td>
                <td><strong>{attempt.outcome}</strong>{attempt.detail && <small>{attempt.detail}</small>}</td>
                <td>{new Date(attempt.at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Integrity({ result, busy, error, disabled, onVerify }: {
  result: IntegrityResult | null;
  busy: boolean;
  error: string;
  disabled: boolean;
  onVerify: () => void;
}) {
  return (
    <section className="utility-body">
      <h3>USB media integrity</h3>
      <p className="muted">Check the installer assets, APKs, Smart Switch backup, and documentation against the release manifest.</p>
      <button className="button" disabled={disabled} type="button" onClick={onVerify}>
        {busy ? "Verifying…" : "Verify USB media"}
      </button>
      {busy && <progress aria-label="Checking media files" className="verify-progress" />}
      {error && <p className="status-error" role="alert">{error}</p>}
      {result && (
        <div role="status" className={result.errors.length ? "status-error" : "status-good"}>
          <p>{result.checked} of {result.total} files verified.</p>
          {result.errors.length > 0 && <ul>{result.errors.map(error => <li key={error}>{error}</li>)}</ul>}
        </div>
      )}
    </section>
  );
}

export function SmartSwitch() {
  return (
    <section className="utility-body">
      <h3>Samsung Image Restore</h3>
      <p className="muted">Restore the supplied October 26, 2026 Smart Switch backup on a compatible Samsung Galaxy using Samsung Smart Switch.</p>
      <ol className="restore-steps">
        <li>Use USB media verification to check the supplied backup.</li>
        <li>Place the intact <code>SmartSwitchBackup2</code> folder at the root of a separate USB drive.</li>
        <li>Connect the restore drive to the Galaxy. Open <strong>Settings → Accounts and backup → Smart Switch</strong>.</li>
        <li>Choose the external-storage control, then <strong>Restore from → USB storage</strong>. Select the backup and restore categories. Keep the drive attached until Smart Switch finishes.</li>
      </ol>
      <p className="muted">Available restore categories and prompts depend on the receiving Galaxy and the backup’s encryption. The media documentation includes the full restore procedure.</p>
    </section>
  );
}
