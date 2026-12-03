export interface ApkFile {
  name: string;
  size: number;
  sha256: string;
  split?: string;
  signers: string[];
}

export interface Application {
  id: string;
  name: string;
  packageName: string;
  versionName: string;
  versionCode: string;
  minSdk: number;
  targetSdk: number;
  maxSdk?: number;
  abis: string[];
  features: string[];
  files: ApkFile[];
}

export interface ReleaseCatalog {
  release: string;
  sourceCommit: string;
  applications: Application[];
}

export interface IntegrityResult {
  checked: number;
  total: number;
  errors: string[];
}

export interface Attempt {
  at: string;
  app: string;
  version: string;
  device: string;
  outcome: "Installed" | "Skipped" | "Failed" | "Canceled";
  detail: string;
}

export interface LogEntry {
  id: number;
  time: string;
  message: string;
  level: "info" | "success" | "warning";
}
