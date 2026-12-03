import type { Application } from "./types";

export interface DeviceInfo {
  manufacturer: string;
  model: string;
  serial: string;
  androidVersion: string;
  sdk: number;
  abis: string[];
  freeBytes: number;
}

export interface CompatibilityReport {
  appId: string;
  compatible: boolean;
  reasons: string[];
  installedVersionCode?: string;
}

export class CompatibilityError extends Error {
  constructor(readonly report: CompatibilityReport) {
    super(report.reasons.join(" "));
    this.name = "CompatibilityError";
  }
}

export function apkBytes(app: Application): number {
  return app.files.reduce((sum, file) => sum + file.size, 0);
}

export function parseDeviceFeatures(output: string): ReadonlyMap<string, number> {
  const features = new Map<string, number>();
  for (const line of output.split(/\r?\n/)) {
    const feature = /^feature:([\w.]+)(?:=(\d+|0x[\da-f]+))?$/i.exec(line.trim());
    if (feature) features.set(feature[1], Number(feature[2] ?? 0));
  }
  return features;
}

export function assessCompatibility(
  app: Application,
  info: DeviceInfo,
  features: ReadonlyMap<string, number>,
  installedVersionCode?: string,
): CompatibilityReport {
  const reasons: string[] = [];
  const targetFloor = info.sdk >= 35 ? 24 : info.sdk === 34 ? 23 : 0;
  if (info.sdk < app.minSdk) {
    reasons.push(`Requires Android API ${app.minSdk} or later. This device reports API ${info.sdk}.`);
  }
  if (app.maxSdk !== undefined && info.sdk > app.maxSdk) {
    reasons.push(`Supports Android API through ${app.maxSdk}. This device reports API ${info.sdk}.`);
  }
  if (app.targetSdk < targetFloor) {
    reasons.push(`Android requires a target API of at least ${targetFloor} for installation. This app targets API ${app.targetSdk}.`);
  }
  if (app.abis.length > 0 && !app.abis.some((abi) => info.abis.includes(abi))) {
    reasons.push(`Requires ${app.abis.join(" or ")}. This device reports ${info.abis.join(", ")}.`);
  }
  for (const requirement of app.features) {
    const [name, version] = requirement.split("=");
    const available = features.get(name);
    if (available === undefined || (version !== undefined && available < Number(version))) {
      reasons.push(`Device does not report required feature ${requirement}.`);
    }
  }
  if (apkBytes(app) > info.freeBytes) {
    reasons.push("Available app storage is smaller than the APK payload.");
  }
  if (installedVersionCode !== undefined && BigInt(installedVersionCode) > BigInt(app.versionCode)) {
    reasons.push(`Installed version code ${installedVersionCode} is newer than the media's version code ${app.versionCode}.`);
  }
  return { appId: app.id, compatible: reasons.length === 0, reasons, installedVersionCode };
}
