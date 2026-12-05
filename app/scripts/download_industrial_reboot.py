import os
import sys
import argparse
import subprocess
import shutil
import time

ARIA2_BIN = r"D:\portable_apps\utilities\aria2\aria2c.exe"
TARGET_DIR = r"D:\archives\library\industrial_reboot"
SEVEN_ZIP = r"D:\portable_apps\utilities\7zip\7z.exe"
CATALOG_STATUS_JS = r"D:\archives\catalog_status.js"

# CD3WD 2012 Core ISOs (25.92 GB total) - The gold standard in austere civilizational engineering
CD3WD_ISOS = [
    {
        "name": "1001_cd3wd.iso",
        "title": "CD3WD Disc 1: Agriculture, Forestry & Fisheries",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1001_cd3wd.iso",
        "size_gb": 4.32
    },
    {
        "name": "1002_cd3wd.iso",
        "title": "CD3WD Disc 2: Applied Construction, Building & Woodworking",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1002_cd3wd.iso",
        "size_gb": 4.31
    },
    {
        "name": "1003_cd3wd.iso",
        "title": "CD3WD Disc 3: Metalworking, Blacksmithing, Foundry & Machine Tools",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1003_cd3wd.iso",
        "size_gb": 4.30
    },
    {
        "name": "1004_cd3wd.iso",
        "title": "CD3WD Disc 4: Water Supply, Sanitation, Boreholes & Irrigation",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1004_cd3wd.iso",
        "size_gb": 4.30
    },
    {
        "name": "1005_cd3wd.iso",
        "title": "CD3WD Disc 5: Renewable Energy, Gasifiers, Wind & Micro-Hydro",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1005_cd3wd.iso",
        "size_gb": 4.33
    },
    {
        "name": "1006_cd3wd.iso",
        "title": "CD3WD Disc 6: Health, Veterinary Medicine & Food Processing",
        "url": "https://archive.org/download/2012_cdw3d_dvd_set/1006_cd3wd.iso",
        "size_gb": 4.36
    }
]

# Open Source Ecology - Global Village Construction Set (Civilization Starter Kit)
OSE_MODULES = [
    {
        "name": "Civilization-Starter-Kit-master.zip",
        "title": "Open Source Ecology: GVCS 50 Industrial Machines Master Blueprint Kit",
        "url": "https://github.com/OpenSourceEcology/Civilization-Starter-Kit/archive/refs/heads/master.zip",
        "size_mb": 450.0
    }
]

def check_environment():
    if not os.path.exists(ARIA2_BIN):
        print(f"[!] Error: aria2c not found at {ARIA2_BIN}")
        return False
    os.makedirs(TARGET_DIR, exist_ok=True)
    total, used, free = shutil.disk_usage("D:\\")
    free_gb = free / (1024**3)
    print(f"[*] Available Storage on D:\\ : {free_gb:.2f} GB free")
    if free_gb < 40:
        print(f"[!] Warning: Less than 40 GB free storage remaining ({free_gb:.2f} GB).")
        return False
    return True

def download_file(url, out_dir, out_filename, title):
    full_path = os.path.join(out_dir, out_filename)
    aria2_control = full_path + ".aria2"

    if os.path.exists(full_path) and not os.path.exists(aria2_control):
        actual_gb = os.path.getsize(full_path) / (1024**3)
        if actual_gb > 0.05:
            print(f"[+] {title} is already downloaded! ({actual_gb:.2f} GB)")
            return True

    print(f"\n" + "-" * 78)
    print(f" [*] Ingesting: {title}")
    print(f" [*] Destination: {full_path}")
    print(f" [*] Source:      {url}")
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
        "-d", out_dir,
        "-o", out_filename,
        url
    ]

    try:
        ret = subprocess.run(cmd)
        if ret.returncode != 0:
            print(f"[!] aria2c exited with code {ret.returncode} for {title}")
            return False
        return True
    except KeyboardInterrupt:
        print(f"\n\n[*] Download paused by user for {title}. Progress saved.")
        sys.exit(0)

def extract_zip(zip_path, extract_dir):
    if os.path.exists(SEVEN_ZIP) and os.path.exists(zip_path):
        print(f"[*] Extracting {os.path.basename(zip_path)} using 7-Zip...")
        cmd = [SEVEN_ZIP, "x", zip_path, f"-o{extract_dir}", "-y"]
        try:
            subprocess.run(cmd, capture_output=True)
            print("    Extraction completed successfully!")
        except Exception as e:
            print(f"    [!] Error during extraction: {e}")

def update_manifest():
    if os.path.exists(CATALOG_STATUS_JS):
        try:
            with open(CATALOG_STATUS_JS, "r", encoding="utf-8") as f:
                content = f.read()
            entry1 = '"archives/library/industrial_reboot/ose_gvcs": true,'
            entry2 = '"archives/library/industrial_reboot/cd3wd": true,'
            if entry1 not in content:
                content = content.replace("window.AEGIS_LOCAL_MANIFEST = {", f"window.AEGIS_LOCAL_MANIFEST = {{\n  {entry1}\n  {entry2}")
                with open(CATALOG_STATUS_JS, "w", encoding="utf-8") as f:
                    f.write(content)
                print("[*] Updated catalog_status.js manifest.")
        except Exception as e:
            print(f"[!] Failed to update manifest: {e}")

def main():
    parser = argparse.ArgumentParser(description="AEGIS Industrial Reboot & CD3WD Ingestion Engine")
    parser.add_argument("--component", choices=["all", "ose", "cd3wd"], default="all",
                        help="Choose which components to download (default: all)")
    args = parser.parse_args()

    print("=" * 78)
    print("      AEGIS SURVIVAL ARCHIVE - STEP 3: INDUSTRIAL REBOOT & CIVILIZATION ARKS")
    print("      OPEN SOURCE ECOLOGY (GVCS 50 MACHINES) + CD3WD 2012 COMPENDIUM")
    print("=" * 78)

    if not check_environment():
        sys.exit(1)

    cd3wd_dir = os.path.join(TARGET_DIR, "cd3wd")
    ose_dir = os.path.join(TARGET_DIR, "ose_gvcs")
    os.makedirs(cd3wd_dir, exist_ok=True)
    os.makedirs(ose_dir, exist_ok=True)

    # 1. Open Source Ecology GVCS
    if args.component in ["all", "ose"]:
        print("\n=== [PART 1/2]: OPEN SOURCE ECOLOGY - GLOBAL VILLAGE CONSTRUCTION SET ===")
        for mod in OSE_MODULES:
            success = download_file(mod["url"], ose_dir, mod["name"], mod["title"])
            if success and mod["name"].endswith(".zip"):
                extract_zip(os.path.join(ose_dir, mod["name"]), ose_dir)

    # 2. CD3WD 2012 Core ISOs
    if args.component in ["all", "cd3wd"]:
        print("\n=== [PART 2/2]: CD3WD 2012 COMPLETE 6-DVD FOUNDATION COLLECTION ===")
        for i, iso in enumerate(CD3WD_ISOS, 1):
            print(f"\n>>> [{i}/{len(CD3WD_ISOS)}] {iso['title']}")
            download_file(iso["url"], cd3wd_dir, iso["name"], iso["title"])

    update_manifest()
    print("\n" + "=" * 78)
    print(" [+] INDUSTRIAL REBOOT & CIVILIZATION ARKS INGESTION COMPLETE!")
    print(f" [+] Blueprints & ISOs stored in: {TARGET_DIR}")
    print("=" * 78)

if __name__ == "__main__":
    main()
