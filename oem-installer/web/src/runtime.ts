import type { Attempt, IntegrityResult, ReleaseCatalog } from "./types";

async function responseFor(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, { cache: "no-store", ...init });
  if (!response.ok) {
    throw new Error(`The USB runtime returned HTTP ${response.status}.`);
  }
  return response;
}

export async function loadCatalog(signal: AbortSignal): Promise<ReleaseCatalog> {
  const response = await responseFor("/api/catalog", { signal });
  return response.json();
}

async function runtimeAction(path: string): Promise<Response> {
  const session = await responseFor("/api/session");
  const { token } = await session.json() as { token: string };
  return responseFor(path, {
    method: "POST",
    headers: { "X-Dualscan-Token": token },
  });
}

export async function verifyMedia(): Promise<IntegrityResult> {
  const response = await runtimeAction("/api/verify");
  return response.json();
}

export async function stopRuntime(): Promise<void> {
  await runtimeAction("/api/shutdown");
}

const historyKey = "dualscan.installation-history.v1";
const historyLimit = 150;

export function readHistory(): Attempt[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(historyKey) ?? "null");
    return Array.isArray(value) ? value.filter(isAttempt).slice(0, historyLimit) : [];
  } catch {
    return [];
  }
}

function isAttempt(row: unknown): row is Attempt {
  if (typeof row !== "object" || row === null) return false;
  const { at, app, version, device, outcome, detail } = row as Partial<Attempt>;
  return [at, app, version, device, detail].every(value => typeof value === "string") &&
    typeof outcome === "string" &&
    ["Installed", "Skipped", "Failed", "Canceled"].includes(outcome);
}

export function recordAttempt(history: Attempt[], attempt: Attempt): Attempt[] {
  return [attempt, ...history].slice(0, historyLimit);
}

export function saveHistory(history: Attempt[]): boolean {
  try {
    localStorage.setItem(historyKey, JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
