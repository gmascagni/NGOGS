#!/usr/bin/env python3
"""
AEGIS Cold Storage Integrity Verifier
Zero-dependency, multi-OS SHA-256 verification and manifest generator.

Security Note (D6):
  archives/checksums.sha256 detects storage corruption/bit-rot only. Because it
  lives unsigned on the same drive by default, it does not protect against
  deliberate tampering unless verified against a detached signature (--verify-signature)
  or a known-good hash kept on separate read-only media.
"""

import os
import sys
import base64
import hashlib
import argparse
import shutil
import subprocess
from pathlib import Path

BUFFER_SIZE = 1024 * 1024 * 8  # 8 MB read buffer for fast disk I/O

SKIP_PREFIXES = (
    'portable_apps/media/vlc/',
    'portable_apps/diagnostics/',
    'archives/library/maps/natural_earth/',
    'archives/library/industrial_reboot/ose_gvcs/',
    'scratch/',
)

CORE_ROOT_FILES = {
    'index.html',
    'aegis_server.py',
    'START_WINDOWS.bat',
    'STOP_WINDOWS.bat',
    'START_LINUX_MAC.sh',
    'verify_integrity.py',
    'assets/css/styles.css',
    'assets/js/app.js',
    'assets/js/voice-guide.js',
    'archives/zim/library.xml',
}

def _should_skip_rel(rel_path):
    low = rel_path.lower()
    return any(low.startswith(p) for p in SKIP_PREFIXES)

def compute_sha256(filepath, quiet=False):
    """Compute SHA-256 hash using an 8MB buffer for high-throughput disk reads."""
    hasher = hashlib.sha256()
    total_bytes = os.path.getsize(filepath)
    bytes_read = 0

    with open(filepath, 'rb') as f:
        while True:
            chunk = f.read(BUFFER_SIZE)
            if not chunk:
                break
            hasher.update(chunk)
            bytes_read += len(chunk)
            if not quiet and total_bytes > 0:
                pct = (bytes_read / total_bytes) * 100
                print(f"\r  Hashing {os.path.basename(filepath)}: {pct:5.1f}% ({bytes_read / (1024*1024):.1f} MB)", end="", flush=True)

    if not quiet:
        print()
    return hasher.hexdigest()

def verify_manifest(manifest_path, base_dir, quick=False, max_mb=50):
    """Verify archives and weights listed in the checksums.sha256 manifest."""
    if not os.path.isfile(manifest_path):
        print(f"[!] Error: Manifest not found at {manifest_path}")
        print("    To generate an initial manifest, run: python verify_integrity.py --generate")
        return False

    print(f"[*] Reading manifest: {manifest_path}")
    print(f"[*] Root directory:  {base_dir}")
    if quick:
        print(f"[*] Quick mode:      Verifying entries <= {max_mb} MB\n")
    else:
        print()

    passed = 0
    failed = 0
    missing = 0
    skipped = 0
    max_bytes = max_mb * 1024 * 1024

    with open(manifest_path, 'r', encoding='utf-8') as f:
        lines = [line.strip() for line in f if line.strip() and not line.startswith('#')]

    for line in lines:
        parts = line.split(maxsplit=1)
        if len(parts) != 2:
            continue
        expected_hash, rel_path = parts[0], parts[1].lstrip('*').strip()
        full_path = os.path.join(base_dir, rel_path.replace('/', os.sep))

        if not os.path.isfile(full_path):
            print(f"[*] Checking: {rel_path}")
            print(f"    \033[91m[MISSING]\033[0m File does not exist on disk!")
            missing += 1
            continue

        if quick and os.path.getsize(full_path) > max_bytes:
            skipped += 1
            continue

        print(f"[*] Checking: {rel_path}")
        actual_hash = compute_sha256(full_path)
        if actual_hash.lower() == expected_hash.lower():
            print(f"    \033[92m[PASSED]\033[0m SHA-256 matches verified baseline.")
            passed += 1
        else:
            print(f"    \033[91m[FAILED CORRUPTED]\033[0m Expected: {expected_hash}")
            print(f"                       Calculated: {actual_hash}")
            failed += 1

    print("\n" + "=" * 70)
    print(f"Verification Summary: {passed} PASSED | {failed} CORRUPTED | {missing} MISSING | {skipped} SKIPPED (> {max_mb} MB)")
    print("=" * 70)
    return failed == 0 and missing == 0

def _iter_target_files(base_dir):
    """Yield sorted relative paths for core scripts and knowledge/model archives."""
    target_extensions = {'.zim', '.pdf', '.epub', '.gguf', '.bin'}
    rel_paths = set()

    for rel in sorted(CORE_ROOT_FILES):
        full = os.path.join(base_dir, rel.replace('/', os.sep))
        if os.path.isfile(full):
            rel_paths.add(rel)

    archives_dir = os.path.join(base_dir, 'archives')
    if os.path.isdir(archives_dir):
        for root, _, files in os.walk(archives_dir):
            for file in sorted(files):
                ext = os.path.splitext(file)[1].lower()
                if ext in target_extensions:
                    full_path = os.path.join(root, file)
                    if os.path.exists(full_path + '.aria2'):
                        continue
                    rel_path = os.path.relpath(full_path, base_dir).replace(os.sep, '/')
                    if not _should_skip_rel(rel_path):
                        rel_paths.add(rel_path)

    return sorted(rel_paths)

def generate_manifest(manifest_path, base_dir):
    """Generate SHA-256 manifest for core scripts and all ZIM, PDF, EPUB, and GGUF files."""
    print(f"[*] Generating SHA-256 manifest for directory: {base_dir}")
    records = []
    for rel_path in _iter_target_files(base_dir):
        full_path = os.path.join(base_dir, rel_path.replace('/', os.sep))
        print(f"[*] Indexing {rel_path}...")
        file_hash = compute_sha256(full_path)
        records.append(f"{file_hash} *{rel_path}\n")

    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, 'w', encoding='utf-8') as f:
        f.write("# AEGIS Offline Cold Storage Integrity Manifest (SHA-256)\n")
        f.write("# Format: <sha256_hash> *<relative_path_from_drive_root>\n")
        f.write(f"# Updated: {len(records)} files verified\n\n")
        f.writelines(records)

    print(f"\n[OK] Manifest created with {len(records)} entries at {manifest_path}")

def update_manifest(manifest_path, base_dir, max_new_mb=0):
    """Update manifest: refresh core files, preserve unchanged existing hashes, and hash new archives."""
    print(f"[*] Updating SHA-256 manifest for directory: {base_dir}")
    existing = {}
    if os.path.isfile(manifest_path):
        with open(manifest_path, 'r', encoding='utf-8') as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith('#'):
                    continue
                parts = s.split(maxsplit=1)
                if len(parts) == 2:
                    h, rel = parts[0], parts[1].lstrip('*').strip()
                    if not _should_skip_rel(rel):
                        existing[rel] = h

    target_files = _iter_target_files(base_dir)
    records = []
    max_new_bytes = max_new_mb * 1024 * 1024 if max_new_mb > 0 else None

    for rel_path in target_files:
        full_path = os.path.join(base_dir, rel_path.replace('/', os.sep))
        if not os.path.isfile(full_path):
            continue
        fsize = os.path.getsize(full_path)
        must_rehash = (rel_path in CORE_ROOT_FILES) or (rel_path not in existing) or (fsize <= 50 * 1024 * 1024)
        if not must_rehash:
            records.append(f"{existing[rel_path]} *{rel_path}\n")
            continue
        if rel_path not in existing and max_new_bytes is not None and os.path.getsize(full_path) > max_new_bytes:
            print(f"[-] Skipping oversized new file (> {max_new_mb} MB): {rel_path}")
            continue
        print(f"[*] Hashing {rel_path}...")
        file_hash = compute_sha256(full_path)
        records.append(f"{file_hash} *{rel_path}\n")

    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, 'w', encoding='utf-8') as f:
        f.write("# AEGIS Offline Cold Storage Integrity Manifest (SHA-256)\n")
        f.write("# Format: <sha256_hash> *<relative_path_from_drive_root>\n")
        f.write(f"# Updated: {len(records)} files verified\n\n")
        f.writelines(records)

    print(f"\n[OK] Manifest updated with {len(records)} entries at {manifest_path}")

def generate_ed25519_keypair(out_dir):
    """Generate a detached Ed25519 keypair outside the archive drive."""
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    from cryptography.hazmat.primitives import serialization

    os.makedirs(out_dir, exist_ok=True)
    priv = Ed25519PrivateKey.generate()
    pub = priv.public_key()
    priv_path = os.path.join(out_dir, "aegis_manifest_ed25519.key")
    pub_path = os.path.join(out_dir, "aegis_manifest_ed25519.pub")

    priv_pem = priv.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    pub_pem = pub.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    with open(priv_path, "wb") as fh:
        fh.write(priv_pem)
    with open(pub_path, "wb") as fh:
        fh.write(pub_pem)
    print(f"[OK] Generated Ed25519 private key: {priv_path}")
    print(f"[OK] Generated Ed25519 public key:  {pub_path}")
    print("[!] IMPORTANT: Move the private key (.key) onto separate read-only/USB media offline!")


def sign_manifest_ed25519(manifest_path, priv_key_path, sig_out=""):
    """Create a detached Ed25519 base64 signature (.sig) for checksums.sha256."""
    from cryptography.hazmat.primitives import serialization

    if not os.path.isfile(manifest_path):
        print(f"[!] Manifest not found: {manifest_path}")
        return False
    if not os.path.isfile(priv_key_path):
        print(f"[!] Private key not found: {priv_key_path}")
        return False

    with open(priv_key_path, "rb") as fh:
        priv = serialization.load_pem_private_key(fh.read(), password=None)
    with open(manifest_path, "rb") as fh:
        data = fh.read()

    sig = priv.sign(data)
    out_path = sig_out or (manifest_path + ".sig")
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write("AEGIS-ED25519-SIG-V1\n")
        fh.write(base64.b64encode(sig).decode("ascii") + "\n")
    print(f"[OK] Wrote detached Ed25519 manifest signature: {out_path}")
    return True


def verify_detached_signature(manifest_path, sig_path, pubkey_path=""):
    """Verify detached Ed25519 (.sig with --pubkey), minisign (.minisig), or GPG signature."""
    if not os.path.isfile(sig_path):
        print(f"[!] Signature file not found: {sig_path}")
        return False
    if sig_path.lower().endswith('.minisig') and shutil.which('minisign'):
        rc = subprocess.run(['minisign', '-Vm', manifest_path, '-x', sig_path], check=False).returncode
        return rc == 0
    if sig_path.lower().endswith('.asc') and shutil.which('gpg'):
        rc = subprocess.run(['gpg', '--verify', sig_path, manifest_path], check=False).returncode
        return rc == 0

    with open(sig_path, 'r', encoding='utf-8', errors='replace') as fh:
        lines = [ln.strip() for ln in fh if ln.strip()]
    if lines and lines[0] == 'AEGIS-ED25519-SIG-V1' and len(lines) >= 2:
        if not pubkey_path or not os.path.isfile(pubkey_path):
            print("[!] Ed25519 signature requires --pubkey <path_to_aegis_manifest_ed25519.pub>.")
            return False
        try:
            from cryptography.hazmat.primitives import serialization
            with open(pubkey_path, 'rb') as pf:
                pub = serialization.load_pem_public_key(pf.read())
            with open(manifest_path, 'rb') as mf:
                payload = mf.read()
            sig_bytes = base64.b64decode(lines[1].encode('ascii'), validate=True)
            pub.verify(sig_bytes, payload)
            print("[OK] Detached Ed25519 manifest signature VERIFIED.")
            return True
        except Exception as e:
            print(f"[FAILED] Detached Ed25519 signature verification failed: {e}")
            return False

    if shutil.which('gpg'):
        rc = subprocess.run(['gpg', '--verify', sig_path, manifest_path], check=False).returncode
        return rc == 0
    print("[!] Unsupported signature format or missing verification tool.")
    return False


def main():
    parser = argparse.ArgumentParser(
        description="AEGIS Offline Drive Integrity Verification (bit-rot manifest; use --verify-signature with external media key for tamper resistance)"
    )
    parser.add_argument("--generate", action="store_true", help="Generate a new checksums.sha256 file")
    parser.add_argument("--update", action="store_true", help="Refresh core & <=50MB files and hash new archives without rehashing unchanged large ZIMs")
    parser.add_argument("--quick", action="store_true", help="Verify only entries <= 50 MB for rapid checks")
    parser.add_argument("--max-new-mb", type=int, default=0, help="In --update mode, skip new files larger than N MB (0 = no limit)")
    parser.add_argument("--manifest", default="archives/checksums.sha256", help="Path to manifest file")
    parser.add_argument("--keygen", default="", help="Generate a detached Ed25519 keypair in the given off-drive directory")
    parser.add_argument("--sign", default="", help="Sign manifest with Ed25519 private key PEM path and write .sig")
    parser.add_argument("--verify-signature", default="", help="Optional path to detached .sig/.minisig/.asc signature kept on separate media")
    parser.add_argument("--pubkey", default="", help="Path to Ed25519 public key PEM when verifying AEGIS .sig")
    parser.add_argument("--root", default=".", help="Drive root directory")
    args = parser.parse_args()

    if args.keygen:
        generate_ed25519_keypair(os.path.abspath(args.keygen))
        return

    drive_root = os.path.abspath(args.root)
    manifest_file = os.path.join(drive_root, args.manifest)

    if args.sign:
        ok = sign_manifest_ed25519(manifest_file, os.path.abspath(args.sign))
        sys.exit(0 if ok else 1)

    if args.verify_signature:
        pub = os.path.abspath(args.pubkey) if args.pubkey else ""
        if not verify_detached_signature(manifest_file, os.path.abspath(args.verify_signature), pubkey_path=pub):
            sys.exit(1)
        if not (args.generate or args.update):
            success = verify_manifest(manifest_file, drive_root, quick=args.quick)
            sys.exit(0 if success else 1)

    if args.generate:
        generate_manifest(manifest_file, drive_root)
    elif args.update:
        update_manifest(manifest_file, drive_root, max_new_mb=args.max_new_mb)
    else:
        success = verify_manifest(manifest_file, drive_root, quick=args.quick)
        sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()
