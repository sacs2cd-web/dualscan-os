#!/bin/sh
set -eu

media_root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
case "$(uname -m)" in
    x86_64|amd64) architecture=amd64 ;;
    aarch64|arm64) architecture=arm64 ;;
    *) printf '%s\n' 'This edition requires Linux x64 or ARM64.' >&2; exit 1 ;;
esac

cd /
exec "$media_root/runtime/dualscan-linux-$architecture" "$@"
