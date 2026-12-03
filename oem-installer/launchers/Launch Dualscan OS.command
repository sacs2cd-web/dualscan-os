#!/bin/sh
set -eu

media_root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
case "$(uname -m)" in
    arm64) architecture=arm64 ;;
    x86_64)
        architecture=amd64
        if [ "$(/usr/sbin/sysctl -in sysctl.proc_translated 2>/dev/null || true)" = 1 ]; then
            architecture=arm64
        fi
        ;;
    *) printf '%s\n' 'This edition requires an Intel or Apple Silicon Mac.' >&2; exit 1 ;;
esac

cd /
exec "$media_root/runtime/dualscan-darwin-$architecture" "$@"
