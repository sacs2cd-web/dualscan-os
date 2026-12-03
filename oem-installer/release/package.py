#!/usr/bin/env python3
"""Build a byte-verified, portable OEM release from the repository checkout."""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import tempfile
import zipfile


REPO = Path(__file__).resolve().parents[2]
INSTALLER = REPO / "oem-installer"
APK_DIR = "USTFD USPS CRADA APPS Oct 2026"
BACKUP_DIR = "SmartSwitchBackup2"
RELEASE = "1.0.0"
GO_VERSION = "go1.27.4"
BASENAME = "Dualscan-OS-Android-OEM-Stack"
ZIP_NAME = f"{BASENAME}-USB-C.zip"
MANIFEST = f"{BASENAME}-Manifest.json"
CHECKSUMS = f"{BASENAME}-SHA256.txt"
MEDIA_FOLDER = "DUALSCAN_OS"
DISPLAY_NAMES = {
    "com.dualscan.bishiki.draw": ("bishiki-draw", "Bishiki Draw"),
    "com.dualscan.mp": ("diamond-player", "Diamond Player"),
    "com.dualscan.concertparty": ("dualscan-chat", "Dualscan Chat"),
    "com.dualscan.ldacactivator": ("ldac-activator", "LDAC Activator"),
    "com.dualscan.share.lite": ("dualscan-share-lite", "Dualscan Share Lite"),
    "com.ustfdatv.typelockergmail": ("typelocker-gmail", "Typelocker Gmail"),
    "com.ustfd.typelockeroutlook": ("typelocker-outlook", "Typelocker Outlook"),
    "com.usps.myusps_mobile_app_android": ("usps-banking", "USPS Banking"),
    "com.bishiki.uspsmoney.local": ("usps-money", "USPS Money"),
    "com.dualscan.usps.postalcash": ("usps-postal-cash", "USPS Postal Cash"),
    "io.horizontalsystems.bankwallet": ("usps-wallet", "USPS Wallet"),
    "com.bishiki.visausd.local": ("visausd", "VisaUSD"),
    "com.dualscan.guard": ("visausd-pos", "VisaUSD PoS"),
    "com.visausd.typelocker.wallet": ("visausd-wallet", "VisaUSD Wallet"),
}
LAUNCHERS = {"Launch Dualscan OS.cmd", "Launch Dualscan OS.command", "Launch Dualscan OS.sh"}
BLOCK_SIZE = 1024 * 1024


def run(*command, cwd=REPO, env=None):
    result = subprocess.run(command, cwd=cwd, env=env, capture_output=True)
    if result.returncode:
        name = Path(command[0]).name
        output = (result.stderr or result.stdout).decode(errors="replace").strip()
        raise ValueError(f"{name} failed for {command[-1]}: {output}")
    return result.stdout


def read_inventory(source_commit, name, field="files"):
    data = json.loads(run("git", "show", f"{source_commit}:{name}"))[field]
    entries = {item["path"]: item for item in data}
    if len(entries) != len(data):
        raise ValueError(f"Duplicate paths in {name}")
    return entries


def checked_source_inventory(source_commit):
    release = read_inventory(source_commit, "RELEASE_SHA256.json")
    backup = read_inventory(source_commit, "BACKUP_SHA256.json")
    apk = read_inventory(source_commit, "manifests/oem-apk-release.json", "apks")
    installer_files = {path: item for path, item in release.items() if path.startswith(f"{APK_DIR}/")}
    if {path for path in installer_files if path.endswith(".apk")} != set(apk):
        raise ValueError("Standalone APK inventory does not match the release inventory")
    release_backup = {path: item for path, item in release.items() if path.startswith(f"{BACKUP_DIR}/")}
    if release_backup != backup:
        raise ValueError("Smart Switch backup inventory does not match the release inventory")
    inventory = release_backup | installer_files

    tree_paths = run("git", "ls-tree", "-r", "--name-only", "-z", source_commit, "--", APK_DIR, BACKUP_DIR)
    git_paths = set(tree_paths.decode().strip("\0").split("\0"))
    working_paths = {
        path.relative_to(REPO).as_posix()
        for directory in (APK_DIR, BACKUP_DIR)
        for path in files_under(REPO / directory)
    }
    for label, actual in (("Git tree", git_paths), ("working tree", working_paths)):
        if actual != set(inventory):
            delta = sorted(actual.symmetric_difference(inventory))
            raise ValueError(f"Unexpected or missing files in {label}: {', '.join(delta)}")
    lfs_lines = run("git", "lfs", "ls-files", "--long", source_commit).decode().splitlines()
    for line in lfs_lines:
        match = re.fullmatch(r"([0-9a-f]{64}) [*-] (.+)", line)
        if not match:
            raise ValueError("Could not read the Git LFS source inventory")
        oid, path = match.groups()
        if path not in inventory:
            continue
        pointer = run("git", "show", f"{source_commit}:{path}").decode().splitlines()
        if pointer != ["version https://git-lfs.github.com/spec/v1", f"oid sha256:{oid}",
                       f"size {inventory[path]['bytes']}"] or oid != inventory[path]["sha256"]:
            raise ValueError(f"Git LFS pointer disagrees with the published inventory: {path}")
    return inventory, apk


def files_under(root):
    if not root.is_dir() or root.is_symlink():
        raise ValueError(f"Missing or invalid directory: {root}")
    files = []
    for path in root.rglob("*"):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise ValueError(f"Non-regular media entry: {path}")
        if path.is_file():
            files.append(path)
    return sorted(files)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def copy_verified(source_path, destination, expected):
    destination.parent.mkdir(parents=True, exist_ok=True)
    sha256 = hashlib.sha256()
    size = 0
    with (REPO / source_path).open("rb") as source, destination.open("xb") as target:
        chunk = source.read(BLOCK_SIZE)
        if chunk.startswith(b"version https://git-lfs.github.com/spec/v1\n"):
            raise ValueError(f"Unresolved Git LFS pointer: {source_path}. Run git lfs pull first.")
        while chunk:
            target.write(chunk)
            size += len(chunk)
            sha256.update(chunk)
            chunk = source.read(BLOCK_SIZE)
    if (size, sha256.hexdigest()) != (expected["bytes"], expected["sha256"]):
        raise ValueError(f"Source payload does not match the published release: {source_path}")


def features_and_limits(xml):
    features = set()
    limits = {}
    element = None
    attributes = {}

    def read_element():
        if element == "uses-sdk" and "maxSdkVersion" in attributes:
            limits["maxSdk"] = int(attributes["maxSdkVersion"], 0)
        if element in ("manifest", "application"):
            if attributes.get("isSplitRequired", "false") not in ("false", "0", "0x0"):
                limits["requiresSplits"] = True
        if element != "uses-feature" or attributes.get("required") in ("false", "0", "0x0"):
            return
        name = attributes.get("name")
        if name:
            version = int(attributes.get("version", "0"), 0)
            features.add(f"{name}={version}" if version else name)
        elif "glEsVersion" in attributes:
            features.add(f"reqGlEsVersion={int(attributes['glEsVersion'], 0)}")

    for line in xml.splitlines():
        tag = re.match(r"\s*E: (\S+)", line)
        if tag:
            read_element()
            element, attributes = tag[1], {}
            continue
        attribute = re.match(r'\s*A: (?:http://schemas\.android\.com/apk/res/android:)?'
                             r'([\w.]+)(?:\(0x[0-9a-f]+\))?=(?:"([^"]*)"|(\S+))', line)
        if attribute:
            attributes[attribute[1]] = attribute[2] if attribute[2] is not None else attribute[3]
    read_element()
    return sorted(features), limits


def inspect_apk(sdk, path, expected, base_min_sdk=None):
    badging = run(sdk / "aapt2", "dump", "badging", path).decode()
    package_line = next((line for line in badging.splitlines() if line.startswith("package: ")), "")
    package = dict(re.findall(r"(\w+)='([^']*)'", package_line))
    split = package.get("split")
    identity = (package.get("name"), package.get("versionName", ""), package.get("versionCode"), split)
    if identity != (expected["packageName"], expected.get("versionName", ""), expected["versionCode"],
                    expected.get("split")):
        raise ValueError(f"APK identity does not match the published release: {path.name}")
    signature_options = ["--min-sdk-version", str(base_min_sdk)] if split else []
    if split and base_min_sdk is None:
        raise ValueError(f"Split has no corresponding base APK: {path.name}")
    signature = run(sdk / "apksigner", "verify", "--verbose", "--print-certs", *signature_options, path).decode()
    signers = sorted(re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]{64})$", signature, re.M))
    subjects = re.findall(r"^Signer #\d+ certificate DN: (.+)$", signature, re.M)
    schemes = re.findall(r"^Verified using (v[\d.]+) scheme \(.+\): true$", signature, re.M)
    if not signers or not set(schemes).intersection({"v2", "v3", "v3.1"}):
        raise ValueError(f"APK lacks a verified whole-file signature: {path.name}")
    xml = run(sdk / "aapt2", "dump", "xmltree", "--file", "AndroidManifest.xml", path).decode()
    features, limits = features_and_limits(xml)
    min_sdk = re.search(r"^minSdkVersion:'(\d+)'$", badging, re.M)
    target_sdk = re.search(r"^targetSdkVersion:'(\d+)'$", badging, re.M)
    native = re.search(r"^native-code:(.*)$", badging, re.M)
    if not split and (not min_sdk or not target_sdk):
        raise ValueError(f"APK has no numeric minimum or target SDK: {path.name}")
    record = {
        "name": path.name, "size": expected["bytes"], "sha256": expected["sha256"],
        "signers": signers, "signerSubjects": subjects, "signatureSchemes": schemes,
    }
    if split:
        record["split"] = split
    app = {
        "packageName": identity[0], "versionName": identity[1], "versionCode": identity[2],
        "minSdk": int(min_sdk[1]) if min_sdk else base_min_sdk,
        "targetSdk": int(target_sdk[1]) if target_sdk else base_min_sdk, "features": features,
        "abis": sorted(re.findall(r"'([^']+)'", native[1])) if native else [],
    }
    if "maxSdk" in limits:
        app["maxSdk"] = limits["maxSdk"]
    return app, record, limits.get("requiresSplits", False)


def build_catalog(media, apk_inventory, sdk):
    by_package = {}
    for source_path, expected in sorted(apk_inventory.items(), key=lambda item: bool(item[1].get("split"))):
        entries = by_package.get(expected["packageName"], [])
        base_min_sdk = entries[0][0]["minSdk"] if entries else None
        result = inspect_apk(sdk, media / "apks" / PurePosixPath(source_path).name, expected, base_min_sdk)
        by_package.setdefault(result[0]["packageName"], []).append(result)
    if set(by_package) != set(DISPLAY_NAMES):
        raise ValueError("Verified APK packages do not match the 14-entry OEM application library")
    catalog = []
    for package, (app_id, name) in DISPLAY_NAMES.items():
        records = sorted(by_package[package], key=lambda item: item[1].get("split", ""))
        app, base, split_required = records[0]
        splits = records[1:]
        split_names = {record.get("split") for _, record, _ in splits}
        if base.get("split") or None in split_names or len(split_names) != len(splits) or (split_required and not splits):
            raise ValueError(f"Missing base, missing required splits or duplicate splits: {name}")
        for metadata, record, _ in splits:
            if metadata["versionCode"] != app["versionCode"] or record["signers"] != base["signers"]:
                raise ValueError(f"Split has a different version code or signer set: {record['name']}")
        app["abis"] = sorted({abi for metadata, _, _ in records for abi in metadata["abis"]})
        app["features"] = sorted({feature for metadata, _, _ in records for feature in metadata["features"]})
        catalog.append({"id": app_id, "name": name, **app, "files": [record for _, record, _ in records]})
    return catalog


def copy_tree(source, destination):
    for path in files_under(source):
        target = destination / path.relative_to(source)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target)


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def copy_notices(media, source_commit, env):
    notices = media / "legal"
    notices.mkdir()
    tracked = run("git", "ls-tree", "-r", "--name-only", "-z", source_commit, "--", "legal")
    for path in tracked.decode().rstrip("\0").split("\0"):
        target = media / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(run("git", "show", f"{source_commit}:{path}"))
    go_root = Path(run("go", "env", "GOROOT", cwd=INSTALLER / "runtime", env=env).decode().strip())
    for name in ("LICENSE", "PATENTS"):
        shutil.copyfile(go_root / name, notices / f"Go-{name}.txt")
    web = INSTALLER / "web"
    dependencies = run("npm", "ls", "--omit=dev", "--all", "--parseable", cwd=web).decode().splitlines()
    index = {}
    for path in sorted(map(Path, dependencies)):
        if path.resolve() == web:
            continue
        metadata = json.loads((path / "package.json").read_bytes())
        key = f"{metadata['name']}@{metadata['version']}"
        if key in index:
            continue
        texts = sorted(file for file in path.iterdir() if file.is_file() and re.match(
            r"^(copying|licen[cs]es?|notice|ofl)(?:[._-].+)?$", file.name, re.I
        ))
        folder = notices / "web" / key.replace("/", "_")
        if not texts:
            raise ValueError(f"Missing bundled license text for {key}")
        folder.mkdir(parents=True, exist_ok=True)
        for text in texts:
            shutil.copyfile(text, folder / text.name)
        index[key] = {"license": metadata.get("license"), "directory": folder.relative_to(notices).as_posix()}
    write_json(notices / "web-license-index.json", index)


def compile_runtime(media, manifest_hash, env):
    runtime = media / "runtime"
    runtime.mkdir()
    for platform in ("windows", "darwin", "linux"):
        for arch in ("amd64", "arm64"):
            suffix = ".exe" if platform == "windows" else ""
            binary = runtime / f"dualscan-{platform}-{arch}{suffix}"
            print(f"Building {binary.name}", flush=True)
            run("go", "build", "-mod=readonly", "-trimpath", "-buildvcs=false", "-ldflags",
                f"-s -w -buildid= -X main.releaseManifestSHA256={manifest_hash}", "-o", binary, ".",
                cwd=INSTALLER / "runtime", env=env | {"GOOS": platform, "GOARCH": arch, "CGO_ENABLED": "0"})
            binary.chmod(0o755)


def records_for(root):
    return [{"path": file.relative_to(root).as_posix(), "size": file.stat().st_size, "sha256": digest(file)}
            for file in files_under(root)]


def checksums(path, records):
    path.write_text("".join(f"{line['sha256']}  {line['path']}\n" for line in records),
                    encoding="utf-8", newline="\n")


def validate_zip_paths(media):
    casefolded = set()
    for path in media.rglob("*"):
        path = path.relative_to(media).as_posix()
        if path.casefold() in casefolded:
            raise ValueError(f"Case-insensitive pathname collision: {path}")
        for part in path.split("/"):
            if part.endswith((".", " ")) or re.search(r'[<>:"\\|?*\x00-\x1f]', part) or re.fullmatch(
                r"(?i)(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?", part
            ):
                raise ValueError(f"Unsupported Windows/exFAT media pathname: {path}")
        casefolded.add(path.casefold())


def archive_media(media, destination):
    validate_zip_paths(media)
    with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_STORED, allowZip64=True) as archive:
        for path in files_under(media):
            relative = path.relative_to(media)
            entry = zipfile.ZipInfo(f"{MEDIA_FOLDER}/{relative.as_posix()}", date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            executable = relative.parts[0] == "runtime" or (len(relative.parts) == 1 and path.suffix in {".sh", ".command"})
            entry.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
            entry.file_size = path.stat().st_size
            with path.open("rb") as source, archive.open(entry, "w") as target:
                shutil.copyfileobj(source, target, BLOCK_SIZE)


def assemble(source_commit, sdk, output):
    web = INSTALLER / "web" / "dist"
    if not (web / "index.html").is_file():
        raise ValueError("Build the React installer first with npm ci and npm run build in oem-installer/web")
    media = output / MEDIA_FOLDER
    media.mkdir()
    inventory, apk = checked_source_inventory(source_commit)
    catalog_payloads = media / "apks"
    for path, expected in inventory.items():
        relative = PurePosixPath(path)
        target = media / path if relative.parts[0] == BACKUP_DIR else catalog_payloads / relative.name
        copy_verified(path, target, expected)
    catalog = {"release": RELEASE, "sourceCommit": source_commit,
               "applications": build_catalog(media, apk, sdk)}
    print(f"Verified {len(catalog['applications'])} application signatures and verified {len(inventory)} source files", flush=True)

    copy_tree(web, media / "web")
    for name in sorted(LAUNCHERS):
        shutil.copyfile(INSTALLER / "launchers" / name, media / name)
        if name.endswith((".command", ".sh")):
            (media / name).chmod(0o755)
    shutil.copyfile(INSTALLER / "README.md", media / "README.md")
    shutil.copyfile(INSTALLER / "START HERE.txt", media / "START HERE.txt")
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md", "CORE_OEM_COMPONENTS.md", "BACKUP_SHA256.json", "RESTORE.md"):
        (media / name).write_bytes(run("git", "show", f"{source_commit}:{name}"))
    env = os.environ | {"GOTOOLCHAIN": GO_VERSION, "GOFLAGS": "", "GOEXPERIMENT": "", "GOAMD64": "v1",
                        "GOARM64": "v8.0"}
    copy_notices(media, source_commit, env)

    write_json(media / "application-catalog.json", catalog)
    records = records_for(media)
    manifest = media / MANIFEST
    write_json(manifest, {"schemaVersion": 1, **catalog, "files": records})
    manifest_hash = digest(manifest)
    compile_runtime(media, manifest_hash, env)
    runtime_records = [{**record, "path": f"runtime/{record['path']}"} for record in records_for(media / "runtime")]
    all_records = records + runtime_records + [{"path": MANIFEST, "sha256": manifest_hash}]
    checksums(media / CHECKSUMS, sorted(all_records, key=lambda record: record["path"]))
    shutil.copyfile(manifest, output / MANIFEST)
    print("Assembling the deterministic USB-C ZIP", flush=True)
    archive_media(media, output / ZIP_NAME)
    checksums(output / CHECKSUMS, [{"path": name, "sha256": digest(output / name)} for name in (ZIP_NAME, MANIFEST)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--android-build-tools", required=True, type=Path,
                        help="Android SDK build-tools 36.0.0 directory (aapt2 and apksigner)")
    parser.add_argument("--output", required=True, type=Path, help="new directory for the master and release artifacts")
    args = parser.parse_args()
    output = args.output.resolve()
    try:
        if output.exists():
            raise ValueError(f"Output destination already exists: {output}")
        sdk = args.android_build_tools.resolve()
        if not all((sdk / name).is_file() for name in ("aapt2", "apksigner")):
            raise ValueError(f"Expected aapt2 and apksigner in {sdk}")
        props = (sdk / "source.properties").read_text(encoding="utf-8")
        if "Pkg.Revision=36.0.0" not in props.replace(" ", "").splitlines():
            raise ValueError("Use Android SDK build-tools 36.0.0 for this release")
        source_commit = run("git", "rev-parse", "HEAD").decode().strip()
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".dualscan-build-", dir=output.parent) as temporary:
            stage = Path(temporary) / "release"
            stage.mkdir()
            assemble(source_commit, sdk, stage)
            stage.rename(output)
    except (KeyError, OSError, ValueError) as error:
        parser.exit(1, f"Release build failed: {error}\n")
    print(f"Release generated in {output}")


if __name__ == "__main__":
    main()
