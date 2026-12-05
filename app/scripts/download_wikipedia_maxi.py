import os
import sys
import subprocess
import shutil
import time

ARIA2_BIN = r"D:\portable_apps\utilities\aria2\aria2c.exe"
TARGET_DIR = r"D:\archives\zim"
TARGET_FILE = "wikipedia_en_all_maxi_2026-08.zim"
FULL_PATH = os.path.join(TARGET_DIR, TARGET_FILE)
EXPECTED_SHA256 = "34162d18b9f96f494eac48a73a309c72e0bc95d85f76be405d0f5de795854aa6"
DOWNLOAD_URL = "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2026-08.zim"
KIWIX_MANAGE = r"D:\portable_apps\kiwix\win\kiwix-manage.exe"
LIBRARY_XML = r"D:\archives\zim\library.xml"
CATALOG_STATUS_JS = r"D:\archives\catalog_status.js"

def print_banner():
    print("=" * 78)
    print("      AEGIS SURVIVAL ARCHIVE - HIGH-SPEED RESUMABLE ZIM INGESTION")
    print("      TARGET: English Wikipedia Complete (Maxi / All Illustrations)")
    print("      ESTIMATED SIZE: 118.67 GB  |  CONNECTIONS: 8x Parallel Streams")
    print("=" * 78)

def check_environment():
    if not os.path.exists(ARIA2_BIN):
        print(f"[!] Error: aria2c executable not found at {ARIA2_BIN}")
        return False
    
    total, used, free = shutil.disk_usage("D:\\")
    free_gb = free / (1024**3)
    print(f"[*] Available Storage on D:\\ : {free_gb:.2f} GB free")
    if free_gb < 125:
        print(f"[!] Warning: Less than 125 GB free storage remaining ({free_gb:.2f} GB).")
        return False
    return True

def run_download():
    print(f"\n[*] Target Destination: {FULL_PATH}")
    print(f"[*] Source URL:        {DOWNLOAD_URL}")
    print(f"[*] Resumable Engine:  aria2c with 8 parallel streams")
    print(f"[*] Press Ctrl+C at any time to pause safely. Re-running resumes instantly.\n")

    cmd = [
        ARIA2_BIN,
        "-c",                          # Continue / resume partial download
        "-s", "8",                     # 8 connections total
        "-x", "8",                     # Up to 8 connections per server
        "-k", "2M",                    # 2MB minimum split size
        "--file-allocation=none",      # Fast allocation on exFAT without freezes
        "--auto-save-interval=30",     # Commit chunk map to disk every 30s
        "--max-tries=0",               # Infinite retries on network drops
        "--retry-wait=5",              # 5s wait between retries
        "--connect-timeout=30",
        "--timeout=60",
        "--auto-file-renaming=false",
        "--allow-overwrite=true",
        "--summary-interval=5",        # Update console stats every 5s
        "-d", TARGET_DIR,
        "-o", TARGET_FILE,
        DOWNLOAD_URL
    ]

    try:
        ret = subprocess.run(cmd)
        if ret.returncode != 0:
            print(f"\n[!] aria2c exited with return code: {ret.returncode}")
            return False
        return True
    except KeyboardInterrupt:
        print("\n\n[*] Download paused by user. All progress saved to .aria2 state file.")
        print("[*] Re-run this script anytime to resume exactly where you left off.")
        sys.exit(0)

def register_with_kiwix():
    print("\n[*] Registering downloaded ZIM with Kiwix Library...")
    if os.path.exists(KIWIX_MANAGE) and os.path.exists(LIBRARY_XML):
        cmd = [KIWIX_MANAGE, LIBRARY_XML, "add", FULL_PATH]
        try:
            res = subprocess.run(cmd, capture_output=True, text=True)
            print(f"[*] kiwix-manage output: {res.stdout.strip()}")
        except Exception as e:
            print(f"[!] Failed to run kiwix-manage: {e}")
    else:
        print("[!] kiwix-manage or library.xml not found; skipping automatic indexing.")

    # Update catalog_status.js
    if os.path.exists(CATALOG_STATUS_JS):
        try:
            with open(CATALOG_STATUS_JS, "r", encoding="utf-8") as f:
                content = f.read()
            entry1 = f'"archives/zim/{TARGET_FILE}": true,'
            entry2 = '"archives/zim/wikipedia_en_all_maxi.zim": true,'
            if entry1 not in content:
                content = content.replace("window.AEGIS_LOCAL_MANIFEST = {", f"window.AEGIS_LOCAL_MANIFEST = {{\n  {entry1}\n  {entry2}")
                with open(CATALOG_STATUS_JS, "w", encoding="utf-8") as f:
                    f.write(content)
                print("[*] Updated catalog_status.js successfully.")
        except Exception as e:
            print(f"[!] Failed to update catalog_status.js: {e}")

    # Check if kiwix-serve is running and restart it to pick up new library
    try:
        res = subprocess.run(["tasklist", "/FI", "IMAGENAME eq kiwix-serve.exe"], capture_output=True, text=True)
        if "kiwix-serve.exe" in res.stdout:
            print("[*] Restarting kiwix-serve to refresh active library...")
            subprocess.run(["taskkill", "/IM", "kiwix-serve.exe", "/F"], capture_output=True)
            time.sleep(1)
            kiwix_bin = r"D:\portable_apps\kiwix\win\kiwix-serve.exe"
            subprocess.Popen([kiwix_bin, "--port=8080", "--library", LIBRARY_XML], cwd=r"D:\archives\zim", creationflags=subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP)
            print("[*] kiwix-serve restarted successfully!")
    except Exception as e:
        print(f"[!] Notice during kiwix-serve restart: {e}")

def main():
    print_banner()
    if not check_environment():
        sys.exit(1)

    # Check if already complete
    if os.path.exists(FULL_PATH):
        file_size = os.path.getsize(FULL_PATH)
        aria2_control = FULL_PATH + ".aria2"
        if file_size >= 120_000_000_000 and not os.path.exists(aria2_control):
            print(f"\n[+] Wikipedia Maxi ZIM is already fully downloaded! ({file_size / (1024**3):.2f} GB)")
            register_with_kiwix()
            return

    success = run_download()
    if success:
        print("\n" + "=" * 78)
        print(" [+] DOWNLOAD COMPLETED SUCCESSFULLY!")
        print(f" [+] File: {FULL_PATH}")
        print("=" * 78)
        register_with_kiwix()

if __name__ == "__main__":
    main()
