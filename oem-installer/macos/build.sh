#!/bin/bash
set -euo pipefail

readonly manifest_sha256=b3621413d76159625e7e650024db978a426240af9cd9e1fec38649b236740e38
readonly bundle_name='Launch Dualscan OS.app'

usage() {
    printf '%s\n' 'Usage: build.sh --output-dir DIRECTORY [--developer-id IDENTITY] [--notary-profile PROFILE]'
    printf '%s\n' 'Build a universal launcher for the published Dualscan OS USB-C v1.0.0 manifest.'
    printf '%s\n' 'A Developer ID Application certificate is required when requesting notarization.'
}

fail() {
    printf 'Build failed: %s\n' "$1" >&2
    exit 1
}

output_arg=''
developer_id=''
notary_profile=''
while (( $# > 0 )); do
    case "$1" in
        --output-dir|--developer-id|--notary-profile)
            (( $# >= 2 )) && [[ -n "$2" && "$2" != --* ]] || fail "Missing value for $1"
            case "$1" in
                --output-dir) output_arg=$2 ;;
                --developer-id) developer_id=$2 ;;
                --notary-profile) notary_profile=$2 ;;
            esac
            shift 2
            ;;
        -h|--help) usage; exit 0 ;;
        *) fail "Unknown argument: $1" ;;
    esac
done

[[ -n "$output_arg" ]] || { usage >&2; exit 2; }
[[ "$(uname -s)" == Darwin ]] || fail 'Build this app on macOS with Xcode command line tools.'
[[ -z "$developer_id" || "$developer_id" == 'Developer ID Application: '* ]] || fail 'Supply the full Developer ID Application identity.'
[[ -z "$notary_profile" || -n "$developer_id" ]] || fail 'Notarization requires --developer-id.'
command -v go >/dev/null || fail 'Install Go 1.27.4 on the build machine.'

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
installer_dir=$(cd -- "$source_dir/.." && pwd -P)
[[ -f "$source_dir/Launcher.swift" ]] || fail "Missing $source_dir/Launcher.swift"
[[ -f "$installer_dir/web/src/assets/dualscan.png" ]] || fail 'Missing the existing Dualscan artwork.'
/usr/bin/xcrun --sdk macosx --find swiftc >/dev/null
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)

mkdir -p -- "$output_arg"
output_dir=$(cd -- "$output_arg" && pwd -P)
case "$output_dir/" in "$source_dir/"*) fail 'Choose an output directory outside the launcher source.' ;; esac
app="$output_dir/$bundle_name"
[[ ! -e "$app" && ! -L "$app" ]] || fail "Output already exists: $app"

lock="$output_dir/.dualscan-macos-build.lock"
mkdir -- "$lock" || fail "Another build is using $output_dir"
work=''
cleanup() {
    if [[ -n "$work" ]]; then
        rm -rf -- "$work"
    fi
    rmdir -- "$lock"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
work=$(mktemp -d "$output_dir/.dualscan-macos.XXXXXXXX")
bundle="$work/$bundle_name"
bin_dir="$bundle/Contents/MacOS"
resources="$bundle/Contents/Resources"
mkdir -p -- "$bin_dir" "$resources"
cp -- "$source_dir/Info.plist" "$bundle/Contents/Info.plist"
cp -- "$installer_dir/web/src/assets/dualscan.png" "$resources/dualscan.png"
/usr/bin/plutil -lint "$bundle/Contents/Info.plist" >/dev/null

for architecture in arm64 x86_64; do
    printf 'Building macOS %s\n' "$architecture"
    /usr/bin/xcrun --sdk macosx swiftc -O -module-name DualscanLauncher \
        -sdk "$sdk" -target "$architecture-apple-macosx13.0" -framework AppKit \
        "$source_dir/Launcher.swift" -o "$work/launcher-$architecture"
    go_arch=$architecture
    if [[ "$architecture" == x86_64 ]]; then
        go_arch=amd64
    fi
    (
        cd -- "$installer_dir/runtime"
        GOTOOLCHAIN=go1.27.4 GOOS=darwin GOARCH="$go_arch" CGO_ENABLED=0 \
            GOFLAGS= GOEXPERIMENT= GOAMD64=v1 GOARM64=v8.0 \
            go build -mod=readonly -trimpath -buildvcs=false \
            -ldflags "-s -w -buildid= -X main.releaseManifestSHA256=$manifest_sha256" \
            -o "$work/runtime-$architecture" .
    )
done

/usr/bin/xcrun lipo -create "$work/launcher-arm64" "$work/launcher-x86_64" -output "$bin_dir/dualscan-launcher"
/usr/bin/xcrun lipo -create "$work/runtime-arm64" "$work/runtime-x86_64" -output "$bin_dir/dualscan-runtime"
for executable in dualscan-launcher dualscan-runtime; do
    chmod 755 "$bin_dir/$executable"
    /usr/bin/xcrun lipo "$bin_dir/$executable" -verify_arch arm64 x86_64
done

iconset="$work/Dualscan.iconset"
mkdir -- "$iconset"
for size in 16 32 128 256 512; do
    name="icon_${size}x${size}"
    double=$((size * 2))
    /usr/bin/sips -z "$size" "$size" "$resources/dualscan.png" --out "$iconset/$name.png" >/dev/null
    /usr/bin/sips -z "$double" "$double" "$resources/dualscan.png" --out "$iconset/$name@2x.png" >/dev/null
done
/usr/bin/iconutil -c icns "$iconset" -o "$resources/Dualscan.icns"

if [[ -n "$developer_id" ]]; then
    signing=(--sign "$developer_id" --options runtime --timestamp)
else
    signing=(--sign -)
fi
/usr/bin/codesign --force "${signing[@]}" "$bin_dir/dualscan-runtime"
/usr/bin/codesign --force "${signing[@]}" "$bundle"
/usr/bin/codesign --verify --deep --strict "$bundle"

if [[ -n "$notary_profile" ]]; then
    archive="$work/Launch Dualscan OS.zip"
    /usr/bin/ditto -c -k --keepParent "$bundle" "$archive"
    /usr/bin/xcrun notarytool submit "$archive" --keychain-profile "$notary_profile" --wait
    /usr/bin/xcrun stapler staple "$bundle"
    /usr/bin/xcrun stapler validate "$bundle"
    /usr/bin/codesign --verify --deep --strict "$bundle"
    /usr/sbin/spctl --assess --type execute --verbose=2 "$bundle"
fi

[[ ! -e "$app" && ! -L "$app" ]] || fail "Output already exists: $app"
mv -n -- "$bundle" "$output_dir/"
[[ ! -e "$bundle" ]] || fail "Output already exists: $app"
printf 'Built %s\n' "$app"
