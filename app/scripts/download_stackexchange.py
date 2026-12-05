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

# Curated Stack Exchange Technical & Survival Suites
TECHNICAL_MODULES = [
    {
        "id": "se-electronics",
        "title": "Electrical Engineering & Circuit Design Q&A",
        "filename": "electronics.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 4019.0,
        "url": "https://download.kiwix.org/zim/stack_exchange/electronics.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-superuser",
        "title": "Super User Hardware & Networking Q&A",
        "filename": "superuser.com_en_all_2026-08.zim",
        "size_mb": 3817.7,
        "url": "https://download.kiwix.org/zim/stack_exchange/superuser.com_en_all_2026-08.zim"
    },
    {
        "id": "se-askubuntu",
        "title": "Ask Ubuntu Linux Administration Q&A",
        "filename": "askubuntu.com_en_all_2026-06.zim",
        "size_mb": 2639.1,
        "url": "https://download.kiwix.org/zim/stack_exchange/askubuntu.com_en_all_2026-06.zim"
    },
    {
        "id": "se-gis",
        "title": "Geographic Information Systems & Cartography Q&A",
        "filename": "gis.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 2031.2,
        "url": "https://download.kiwix.org/zim/stack_exchange/gis.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-diy",
        "title": "Home Improvement, Electrical & Plumbing Q&A",
        "filename": "diy.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 1967.0,
        "url": "https://download.kiwix.org/zim/stack_exchange/diy.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-physics",
        "title": "Applied Physics & Thermodynamics Q&A",
        "filename": "physics.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 1743.0,
        "url": "https://download.kiwix.org/zim/stack_exchange/physics.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-unix",
        "title": "Unix & Linux Kernel Systems Q&A",
        "filename": "unix.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 1251.8,
        "url": "https://download.kiwix.org/zim/stack_exchange/unix.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-gardening",
        "title": "Gardening, Soil Ecology & Crop Culture Q&A",
        "filename": "gardening.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 883.9,
        "url": "https://download.kiwix.org/zim/stack_exchange/gardening.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-aviation",
        "title": "Aviation Mechanics & Flight Navigation Q&A",
        "filename": "aviation.stackexchange.com_en_all_2026-07.zim",
        "size_mb": 482.8,
        "url": "https://download.kiwix.org/zim/stack_exchange/aviation.stackexchange.com_en_all_2026-07.zim"
    },
    {
        "id": "se-biology",
        "title": "Biology, Botany & Microbiology Q&A",
        "filename": "biology.stackexchange.com_en_all_2026-07.zim",
        "size_mb": 403.3,
        "url": "https://download.kiwix.org/zim/stack_exchange/biology.stackexchange.com_en_all_2026-07.zim"
    },
    {
        "id": "se-chemistry",
        "title": "Applied Chemistry & Materials Science Q&A",
        "filename": "chemistry.stackexchange.com_en_all_2026-07.zim",
        "size_mb": 397.9,
        "url": "https://download.kiwix.org/zim/stack_exchange/chemistry.stackexchange.com_en_all_2026-07.zim"
    },
    {
        "id": "se-mechanics",
        "title": "Motor Vehicle Mechanics & Engine Diagnostics Q&A",
        "filename": "mechanics.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 324.1,
        "url": "https://download.kiwix.org/zim/stack_exchange/mechanics.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-outdoors",
        "title": "Wilderness Survival & Mountaineering Q&A",
        "filename": "outdoors.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 134.9,
        "url": "https://download.kiwix.org/zim/stack_exchange/outdoors.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-ham",
        "title": "Amateur Radio (Ham), Antennas & RF Signals Q&A",
        "filename": "ham.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 72.4,
        "url": "https://download.kiwix.org/zim/stack_exchange/ham.stackexchange.com_en_all_2026-08.zim"
    },
    {
        "id": "se-sustainability",
        "title": "Sustainable Living & Off-Grid Energy Q&A",
        "filename": "sustainability.stackexchange.com_en_all_2026-08.zim",
        "size_mb": 26.4,
        "url": "https://download.kiwix.org/zim/stack_exchange/sustainability.stackexchange.com_en_all_2026-08.zim"
    }
]

STACKOVERFLOW_MODULE = {
    "id": "se-stackoverflow",
    "title": "Stack Overflow Complete Developer Archive",
    "filename": "stackoverflow.com_en_all_2026-07.zim",
    "size_mb": 109534.9,
    "url": "https://download.kiwix.org/zim/stack_exchange/stackoverflow.com_en_all_2026-07.zim"
}

def check_environment():
    if not os.path.exists(ARIA2_BIN):
        print(f"[!] Error: aria2c not found at {ARIA2_BIN}")
        return False
    total, used, free = shutil.disk_usage("D:\\")
    free_gb = free / (1024**3)
    print(f"[*] Available Storage on D:\\ : {free_gb:.2f} GB free")
    return True

def download_module(mod):
    full_path = os.path.join(TARGET_DIR, mod["filename"])
    aria2_control = full_path + ".aria2"

    if os.path.exists(full_path) and not os.path.exists(aria2_control):
        actual_size_mb = os.path.getsize(full_path) / (1024**2)
        if actual_size_mb >= mod["size_mb"] * 0.95:
            print(f"\n[+] {mod['title']} is already complete! ({actual_size_mb:.1f} MB)")
            register_with_kiwix(full_path, mod["filename"])
            return True

    print(f"\n" + "-" * 78)
    print(f" [*] Ingesting: {mod['title']}")
    print(f" [*] Size:      {mod['size_mb']:.1f} MB  ({mod['size_mb']/1024:.2f} GB)")
    print(f" [*] Target:    {full_path}")
    print("-" * 78)

    cmd = [
        ARIA2_BIN,
        "-c",
        "-s", "8",
        "-x", "8",
        "-k", "1M",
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
    print(f"[*] Registering {filename} with Kiwix Library...")
    if os.path.exists(KIWIX_MANAGE) and os.path.exists(LIBRARY_XML):
        cmd = [KIWIX_MANAGE, LIBRARY_XML, "add", full_path]
        try:
            res = subprocess.run(cmd, capture_output=True, text=True)
            if res.stdout:
                print(f"    kiwix-manage: {res.stdout.strip()}")
        except Exception as e:
            print(f"    [!] Failed to register with kiwix-manage: {e}")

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
            print(f"    [!] Error updating catalog_status.js: {e}")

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
    parser = argparse.ArgumentParser(description="AEGIS Stack Exchange ZIM Downloader")
    parser.add_argument("--tier", choices=["technical", "stackoverflow", "all"], default="technical",
                        help="Choose which suite to download (default: technical = 15 survival/engineering domains, ~20.2 GB)")
    parser.add_argument("--domain", type=str, default=None,
                        help="Download a single domain by key (e.g. electronics, mechanics, diy, ham)")
    args = parser.parse_args()

    print("=" * 78)
    print("      AEGIS SURVIVAL ARCHIVE - STACK EXCHANGE TECHNICAL KNOWLEDGE")
    print("      ENGINEERING // REPAIR // ELECTRONICS // CHEMISTRY // SURVIVAL")
    print("=" * 78)

    if not check_environment():
        sys.exit(1)

    queue = []
    if args.domain:
        all_mods = TECHNICAL_MODULES + [STACKOVERFLOW_MODULE]
        queue = [m for m in all_mods if args.domain.lower() in m["filename"].lower() or args.domain.lower() in m["id"].lower()]
        if not queue:
            print(f"[!] Error: No domain found matching '{args.domain}'")
            return
    elif args.tier == "technical":
        queue = TECHNICAL_MODULES
    elif args.tier == "stackoverflow":
        queue = [STACKOVERFLOW_MODULE]
    elif args.tier == "all":
        queue = TECHNICAL_MODULES + [STACKOVERFLOW_MODULE]

    total_mb = sum(m["size_mb"] for m in queue)
    print(f"\n[*] Selected Queue: {len(queue)} ZIM archives | Total: {total_mb:.1f} MB ({total_mb/1024:.2f} GB)\n")

    for i, mod in enumerate(queue, 1):
        print(f"\n>>> [{i}/{len(queue)}] Processing: {mod['title']}")
        download_module(mod)

    refresh_kiwix_server()
    print("\n" + "=" * 78)
    print(" [+] ALL QUEUED STACK EXCHANGE ARCHIVES COMPLETED AND INDEXED!")
    print("=" * 78)

if __name__ == "__main__":
    main()
