#!/usr/bin/env python3
r"""
AEGIS Heavy ZIM Resumable Background Downloader

Downloads large offline ZIM archives (Khan Academy & English Wikipedia Maxi)
into D:\archives\zim using aria2c with HTTP resume (-c) and multi-connection
splitting (-x 16 -s 16), validates each ZIM header, registers it in
library.xml with relative paths, and refreshes catalog_status.js.
"""
import argparse
import os
import re
import shutil
import subprocess
import sys
import time

C_ROOT = r"C:\Users\gmasc\Documents\Antigravity\Ultimate_Know_How_Guide"

HEAVY_ZIMS = [
    (
        "khanacademy_en_all_2023-03.zim",
        "https://download.kiwix.org/zim/other/khanacademy_en_all_2023-03.zim",
    ),
    (
        "wikipedia_en_all_maxi_2026-08.zim",
        "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2026-08.zim",
    ),
]


def log(msg: str) -> None:
    ts = time.strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def normalize_library_xml(library_xml: str) -> None:
    if not os.path.exists(library_xml):
        return
    with open(library_xml, "r", encoding="utf-8") as fh:
        raw = fh.read()
    clean = re.sub(r'path="[^"]*[/\\]([^"/\\]+\.zim)"', r'path="\1"', raw)
    if clean != raw:
        with open(library_xml, "w", encoding="utf-8") as fh:
            fh.write(clean)


def validate_zim_header(zim_path: str) -> bool:
    if not os.path.exists(zim_path) or os.path.getsize(zim_path) < 1024 * 1024:
        return False
    with open(zim_path, "rb") as fh:
        return fh.read(4) == b"ZIM\x04"


def register_and_refresh(root: str, zim_path: str) -> None:
    kiwix_manage = os.path.join(root, "portable_apps", "kiwix", "win", "kiwix-manage.exe")
    library_xml = os.path.join(root, "archives", "zim", "library.xml")
    if os.path.exists(kiwix_manage):
        log(f"Registering {os.path.basename(zim_path)} in {library_xml}...")
        subprocess.run([kiwix_manage, library_xml, "add", zim_path], check=False)
        normalize_library_xml(library_xml)
    update_ps1 = os.path.join(root, "update_catalog_status.ps1")
    if os.path.exists(update_ps1):
        subprocess.run(
            [
                "powershell.exe",
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                update_ps1,
                "-DriveRoot",
                root,
            ],
            check=False,
        )
        src_status = os.path.join(root, "archives", "catalog_status.js")
        dst_status = os.path.join(C_ROOT, "archives", "catalog_status.js")
        if (
            os.path.exists(src_status)
            and os.path.isdir(os.path.dirname(dst_status))
            and os.path.abspath(src_status).lower() != os.path.abspath(dst_status).lower()
        ):
            shutil.copy2(src_status, dst_status)


def main() -> int:
    parser = argparse.ArgumentParser(description="Download heavy AEGIS ZIM archives.")
    parser.add_argument("--root", default=r"D:\\", help="AEGIS archive root (default D:\\)")
    args = parser.parse_args()
    root = args.root.rstrip("\\/") + "\\"

    aria2 = os.path.join(root, "portable_apps", "utilities", "aria2", "aria2c.exe")
    zim_dir = os.path.join(root, "archives", "zim")
    os.makedirs(zim_dir, exist_ok=True)
    if not os.path.exists(aria2):
        log(f"ERROR: aria2c.exe not found at {aria2}")
        return 1

    for filename, url in HEAVY_ZIMS:
        dest = os.path.join(zim_dir, filename)
        aria2_ctrl = dest + ".aria2"
        if validate_zim_header(dest) and not os.path.exists(aria2_ctrl):
            log(f"Already complete and verified: {dest}")
            register_and_refresh(root, dest)
            continue

        log(f"Starting resumable download: {filename} from {url}")
        cmd = [
            aria2,
            "-c",
            "-x",
            "16",
            "-s",
            "16",
            "--file-allocation=none",
            "--allow-overwrite=true",
            "--follow-metalink=mem",
            "--summary-interval=15",
            "--retry-wait=10",
            "--max-tries=0",
            "-d",
            zim_dir,
            "-o",
            filename,
            url,
        ]
        rc = subprocess.run(cmd, check=False).returncode
        if rc != 0:
            log(f"ERROR: aria2c exited with {rc} for {filename}")
            return rc
        if not validate_zim_header(dest):
            log(f"ERROR: ZIM header check failed for {dest}")
            return 1
        log(f"Completed and verified ZIM: {dest} ({os.path.getsize(dest)} bytes)")
        register_and_refresh(root, dest)

    log("All heavy ZIM archives downloaded, verified, and registered.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
