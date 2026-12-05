#!/usr/bin/env python3
r"""
AEGIS Unified Update & Verification Flow (Item 19)

One-command workflow:
1. Snapshot current SHA-256 manifest
2. Refresh PDF full-text search index (unless --skip-index)
3. Refresh catalog readiness status (catalog_status.js)
4. Update checksums.sha256 (skipping active .aria2 partial downloads)
5. Optionally sign checksums.sha256 with detached Ed25519 private key (--sign-key)
6. Verify integrity (--quick by default, or --full)
7. Print clear ADDED / MODIFIED / REMOVED / UNCHANGED report & sync metadata to C:\ mirror
"""
import argparse
import os
import shutil
import subprocess
import sys

C_WORKSPACE = r"C:\Users\gmasc\Documents\Antigravity\Ultimate_Know_How_Guide"


def read_manifest_map(path):
    entries = {}
    if not os.path.isfile(path):
        return entries
    with open(path, "r", encoding="utf-8-sig") as fh:
        for line in fh:
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            parts = s.split(maxsplit=1)
            if len(parts) == 2:
                entries[parts[1].lstrip("*").strip()] = parts[0].lower()
    return entries


def default_root():
    if os.path.isdir(r"D:\archives"):
        return "D:\\"
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    parser = argparse.ArgumentParser(description="AEGIS One-Command Update, Index, and Integrity Verify")
    parser.add_argument("--root", default=default_root(), help="Target AEGIS root directory (default: D:\\ if present, else workspace root)")
    parser.add_argument("--full", action="store_true", help="Run full SHA-256 verification including >50 MB archives")
    parser.add_argument("--skip-index", action="store_true", help="Skip rebuilding archives/search_index.db")
    parser.add_argument("--sign-key", default="", help="Optional Ed25519 PEM private key path to sign checksums.sha256 after update")
    args = parser.parse_args()

    root = os.path.abspath(args.root)
    if len(root) == 2 and root[1] == ":":
        root += "\\"

    manifest_path = os.path.join(root, "archives", "checksums.sha256")
    old_map = read_manifest_map(manifest_path)

    print("======================================================================")
    print(f"AEGIS UPDATE & VERIFY FLOW // Root: {root}")
    print("======================================================================")

    # 1. Refresh FTS5 index
    if not args.skip_index:
        build_idx = os.path.join(root, "scripts", "build_search_index.py")
        if not os.path.isfile(build_idx):
            build_idx = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_search_index.py")
        print("\n[1/4] Refreshing PDF search index...")
        rc = subprocess.run([sys.executable, "-B", build_idx, "--root", root], check=False).returncode
        if rc != 0:
            print(f"[!] Search index refresh failed (exit {rc}).")
            return rc
    else:
        print("\n[1/4] Skipping PDF search index rebuild (--skip-index).")

    # 2. Refresh catalog_status.js on Windows
    update_ps1 = os.path.join(root, "update_catalog_status.ps1")
    if sys.platform == "win32" and os.path.isfile(update_ps1):
        print("\n[2/4] Refreshing catalog readiness manifest...")
        rc = subprocess.run(
            ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", update_ps1, "-DriveRoot", root],
            check=False,
        ).returncode
        if rc != 0:
            print(f"[!] catalog_status.js refresh returned {rc}.")
    else:
        print("\n[2/4] Skipping PowerShell catalog scan on non-Windows host.")

    # 3. Update checksums.sha256
    verify_py = os.path.join(root, "verify_integrity.py")
    print("\n[3/4] Updating SHA-256 manifest...")
    rc = subprocess.run([sys.executable, "-B", verify_py, "--update", "--root", root], check=False).returncode
    if rc != 0:
        return rc

    if args.sign_key:
        print("\n[*] Signing updated checksums.sha256 with detached Ed25519 key...")
        rc = subprocess.run(
            [sys.executable, "-B", verify_py, "--sign", os.path.abspath(args.sign_key), "--root", root],
            check=False,
        ).returncode
        if rc != 0:
            return rc

    # 4. Verify integrity (--quick unless --full)
    print(f"\n[4/4] Verifying integrity ({'FULL' if args.full else 'QUICK <= 50 MB'})...")
    vcmd = [sys.executable, "-B", verify_py, "--root", root]
    if not args.full:
        vcmd.append("--quick")
    v_rc = subprocess.run(vcmd, check=False).returncode

    # Sync metadata back to C:\ workspace if updating D:\
    if os.path.isdir(os.path.join(C_WORKSPACE, "archives")) and os.path.abspath(C_WORKSPACE).lower() != os.path.abspath(root).rstrip("\\").lower():
        for rel in ("archives/search_index.db", "archives/catalog_status.js", "archives/checksums.sha256", "archives/checksums.sha256.sig"):
            src = os.path.join(root, rel.replace("/", os.sep))
            dst = os.path.join(C_WORKSPACE, rel.replace("/", os.sep))
            if os.path.isfile(src):
                shutil.copy2(src, dst)

    # Diff report
    new_map = read_manifest_map(manifest_path)
    added = sorted(k for k in new_map if k not in old_map)
    removed = sorted(k for k in old_map if k not in new_map)
    modified = sorted(k for k in new_map if k in old_map and new_map[k] != old_map[k])
    unchanged = len(new_map) - len(added) - len(modified)

    print("\n----------------------------------------------------------------------")
    print(f"CHANGE SUMMARY: {len(added)} ADDED | {len(modified)} MODIFIED | {len(removed)} REMOVED | {unchanged} UNCHANGED")
    for label, items in (("ADDED", added), ("MODIFIED", modified), ("REMOVED", removed)):
        for item in items[:25]:
            print(f"  [{label}] {item}")
        if len(items) > 25:
            print(f"  [{label}] ... and {len(items) - 25} more")
    print("----------------------------------------------------------------------")

    return v_rc


if __name__ == "__main__":
    sys.exit(main())
