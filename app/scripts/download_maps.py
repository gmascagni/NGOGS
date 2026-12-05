import os
import sys
import argparse
import subprocess
import shutil
import time

ARIA2_BIN = r"D:\portable_apps\utilities\aria2\aria2c.exe"
TARGET_DIR = r"D:\archives\zim"
KIWIX_MANAGE = r"D:\portable_apps\kiwix\win\kiwix-manage.exe"
LIBRARY_XML = r"D:\archives\zim\library.xml"
CATALOG_STATUS_JS = r"D:\archives\catalog_status.js"

MAP_MODULES = {
    "north-america": {
        "title": "OpenStreetMap North America Complete (Offline Vector Maps)",
        "filename": "maps_en_north-america_2026-08.zim",
        "size_gb": 21.10,
        "url": "https://download.kiwix.org/zim/other/maps_en_north-america_2026-08.zim"
    },
    "usa": {
        "title": "OpenStreetMap United States of America Complete",
        "filename": "maps_en_united-states-of-america_2026-06.zim",
        "size_gb": 15.46,
        "url": "https://download.kiwix.org/zim/other/maps_en_united-states-of-america_2026-06.zim"
    },
    "world": {
        "title": "OpenStreetMap Planet Earth Complete (Global Offline Maps)",
        "filename": "maps_en_all_2026-06.zim",
        "size_gb": 72.39,
        "url": "https://download.kiwix.org/zim/other/maps_en_all_2026-06.zim"
    },
    "europe": {
        "title": "OpenStreetMap Europe Complete",
        "filename": "maps_en_europe_2026-08.zim",
        "size_gb": 24.87,
        "url": "https://download.kiwix.org/zim/other/maps_en_europe_2026-08.zim"
    }
}

def check_environment():
    if not os.path.exists(ARIA2_BIN):
        print(f"[!] Error: aria2c not found at {ARIA2_BIN}")
        return False
    total, used, free = shutil.disk_usage("D:\\")
    free_gb = free / (1024**3)
    print(f"[*] Available Storage on D:\\ : {free_gb:.2f} GB free")
    return True

def download_map(mod):
    full_path = os.path.join(TARGET_DIR, mod["filename"])
    aria2_control = full_path + ".aria2"

    if os.path.exists(full_path) and not os.path.exists(aria2_control):
        actual_gb = os.path.getsize(full_path) / (1024**3)
        if actual_gb >= mod["size_gb"] * 0.95:
            print(f"[+] {mod['title']} is already complete! ({actual_gb:.2f} GB)")
            register_with_kiwix(full_path, mod["filename"])
            return True

    print(f"\n" + "-" * 78)
    print(f" [*] Ingesting: {mod['title']}")
    print(f" [*] Target:    {full_path}")
    print(f" [*] Size:      {mod['size_gb']:.2f} GB")
    print(f" [*] Source:    {mod['url']}")
    print("-" * 78)

    cmd = [
        ARIA2_BIN,
        "-c",
        "-s", "8",
        "-x", "8",
        "-k", "2M",
        "--file-allocation=none",
        "--auto-save-interval=30",
        "--max-tries=0",
        "--retry-wait=5",
        "--connect-timeout=30",
        "--timeout=60",
        "--auto-file-renaming=false",
        "--allow-overwrite=true",
        "--summary-interval=5",
        "-d", TARGET_DIR,
        "-o", mod["filename"],
        mod["url"]
    ]

    try:
        ret = subprocess.run(cmd)
        if ret.returncode != 0:
            print(f"[!] aria2c exited with code {ret.returncode} for {mod['title']}")
            return False
        register_with_kiwix(full_path, mod["filename"])
        return True
    except KeyboardInterrupt:
        print(f"\n\n[*] Download paused by user for {mod['title']}. Progress saved.")
        sys.exit(0)

def register_with_kiwix(full_path, filename):
    print(f"[*] Registering map {filename} with Kiwix Library...")
    if os.path.exists(KIWIX_MANAGE) and os.path.exists(LIBRARY_XML):
        cmd = [KIWIX_MANAGE, LIBRARY_XML, "add", full_path]
        try:
            res = subprocess.run(cmd, capture_output=True, text=True)
            if res.stdout:
                print(f"    kiwix-manage: {res.stdout.strip()}")
        except Exception as e:
            print(f"    [!] Error during kiwix-manage registration: {e}")

    # Update catalog_status.js
    if os.path.exists(CATALOG_STATUS_JS):
        try:
            with open(CATALOG_STATUS_JS, "r", encoding="utf-8") as f:
                content = f.read()
            entry = f'"archives/zim/{filename}": true,'
            if entry not in content:
                content = content.replace("window.AEGIS_LOCAL_MANIFEST = {", f"window.AEGIS_LOCAL_MANIFEST = {{\n  {entry}")
                with open(CATALOG_STATUS_JS, "w", encoding="utf-8") as f:
                    f.write(content)
        except Exception as e:
            print(f"    [!] Error updating manifest: {e}")

def refresh_kiwix_server():
    try:
        res = subprocess.run(["tasklist", "/FI", "IMAGENAME eq kiwix-serve.exe"], capture_output=True, text=True)
        if "kiwix-serve.exe" in res.stdout:
            print("[*] Refreshing live kiwix-serve daemon...")
            subprocess.run(["taskkill", "/IM", "kiwix-serve.exe", "/F"], capture_output=True)
            time.sleep(1)
            kiwix_bin = r"D:\portable_apps\kiwix\win\kiwix-serve.exe"
            subprocess.Popen([kiwix_bin, "--port=8080", "--library", LIBRARY_XML], cwd=r"D:\archives\zim", creationflags=subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP)
            print("[*] kiwix-serve refreshed successfully!")
    except Exception as e:
        print(f"[!] Notice during server refresh: {e}")

def main():
    parser = argparse.ArgumentParser(description="AEGIS Offline OpenStreetMap Ingestion Engine")
    parser.add_argument("--region", choices=["north-america", "usa", "world", "europe", "all"], default="north-america",
                        help="Choose region to download (default: north-america = 21.1 GB)")
    args = parser.parse_args()

    print("=" * 78)
    print("      AEGIS SURVIVAL ARCHIVE - STEP 4: OFFLINE OPENSTREETMAP PLANET & REGIONS")
    print("      AIR-GAPPED VECTOR MAPS // TRAILS // ROADS // BRIDGES // CONTOURS")
    print("=" * 78)

    if not check_environment():
        sys.exit(1)

    if args.region == "all":
        queue = list(MAP_MODULES.values())
    else:
        queue = [MAP_MODULES[args.region]]

    total_gb = sum(m["size_gb"] for m in queue)
    print(f"\n[*] Target Map Queue: {len(queue)} archive(s) | Total: {total_gb:.2f} GB\n")

    for i, mod in enumerate(queue, 1):
        print(f"\n>>> [{i}/{len(queue)}] {mod['title']}")
        download_map(mod)

    refresh_kiwix_server()
    print("\n" + "=" * 78)
    print(" [+] OFFLINE MAP INGESTION COMPLETE & REGISTERED WITH KIWIX!")
    print(" [+] Access interactive offline maps at http://localhost:8080/")
    print("=" * 78)

if __name__ == "__main__":
    main()
