#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "==============================================================================="
echo "            AEGIS ARCHIVE INTEGRITY VERIFICATION (SHA-256)"
echo "==============================================================================="
echo ""

if command -v python3 >/dev/null 2>&1; then
    python3 verify_integrity.py
elif command -v sha256sum >/dev/null 2>&1; then
    echo "[*] Using standard sha256sum binary..."
    if [ -f "archives/checksums.sha256" ]; then
        sha256sum -c archives/checksums.sha256
    else
        echo "[!] archives/checksums.sha256 not found!"
    fi
elif command -v shasum >/dev/null 2>&1; then
    echo "[*] Using macOS shasum binary..."
    if [ -f "archives/checksums.sha256" ]; then
        shasum -a 256 -c archives/checksums.sha256
    else
        echo "[!] archives/checksums.sha256 not found!"
    fi
else
    echo "[!] Neither python3 nor sha256 utilities found on this host."
fi
