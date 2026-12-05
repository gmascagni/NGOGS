#!/usr/bin/env python3
"""
AEGIS Household Wi-Fi / Hotspot LAN Launcher (Item 20)

Displays an explicit security warning before binding AEGIS (and Kiwix if available)
to 0.0.0.0 so family phones/tablets on the same private hotspot can connect.
Prints a terminal QR code and URL for one-tap phone access.
"""
import argparse
import os
import shutil
import socket
import subprocess
import sys
import urllib.request


def detect_lan_ip():
    for target in ("10.255.255.255", "192.168.1.1"):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect((target, 1))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
        except Exception:
            pass
        finally:
            s.close()
    return "127.0.0.1"


def print_qr_or_url(url):
    print(f"\n  Phone / Tablet URL:  {url}\n")
    try:
        import qrcode
        qr = qrcode.QRCode(border=1)
        qr.add_data(url)
        qr.make(fit=True)
        qr.print_ascii(invert=True)
    except Exception:
        print("  (Install 'qrcode' Python package for terminal QR rendering, or type the URL above on your phone.)")


def resolve_root():
    if os.path.isdir(r"D:\archives"):
        return "D:\\"
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    parser = argparse.ArgumentParser(description="AEGIS Household Hotspot / LAN Mode Launcher")
    parser.add_argument("--port", type=int, default=8000, help="HTTP port for AEGIS portal (default 8000)")
    parser.add_argument("--yes", action="store_true", help="Acknowledge LAN security warning non-interactively")
    args = parser.parse_args()

    print("======================================================================")
    print("  WARNING: HOUSEHOLD LAN / HOTSPOT MODE")
    print("======================================================================")
    print("  Anyone connected to this Wi-Fi network or phone hotspot will be able to:")
    print("   1. Browse manuals, search the offline library, and query Kiwix (:8080)")
    print("   2. Use the local AI assistant and neural voice guide")
    print("   3. VIEW SAVED TRIAGE CASES & PHOTOS stored on this machine")
    print("  Only use this on a private, password-protected phone hotspot or trusted")
    print("  household network — NEVER on public Wi-Fi.")
    print("======================================================================")

    if not args.yes:
        ans = input("\nType YES to confirm and open AEGIS to your local hotspot: ").strip()
        if ans.upper() != "YES":
            print("[*] Aborted. AEGIS remains loopback-only (127.0.0.1).")
            return 1

    root = resolve_root()
    lan_ip = detect_lan_ip()
    phone_url = f"http://{lan_ip}:{args.port}/"
    print_qr_or_url(phone_url)

    # Start Kiwix bound to 0.0.0.0:8080 if not already listening
    kiwix_proc = None
    kiwix_up = False
    try:
        with urllib.request.urlopen("http://127.0.0.1:8080/", timeout=1.0):
            kiwix_up = True
    except Exception:
        kiwix_up = False

    if not kiwix_up:
        lib_xml = os.path.join(root, "archives", "zim", "library.xml")
        if sys.platform == "win32":
            kw_bin = os.path.join(root, "portable_apps", "kiwix", "win", "kiwix-serve.exe")
        elif sys.platform == "darwin":
            kw_bin = os.path.join(root, "portable_apps", "kiwix", "mac", "kiwix-serve")
        else:
            kw_bin = os.path.join(root, "portable_apps", "kiwix", "linux", "kiwix-serve")
        if os.path.isfile(kw_bin) and os.path.isfile(lib_xml):
            print("[*] Starting Kiwix encyclopedia server on 0.0.0.0:8080 for LAN phones...")
            kiwix_proc = subprocess.Popen(
                [kw_bin, "--port=8080", "--address=0.0.0.0", "--blockexternal", "--nodatealiases", "--library", lib_xml],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

    server_py = os.path.join(root, "aegis_server.py")
    if not os.path.isfile(server_py):
        server_py = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "aegis_server.py")

    try:
        return subprocess.run(
            [sys.executable, "-B", server_py, "--lan", "--port", str(args.port)],
            check=False,
        ).returncode
    except KeyboardInterrupt:
        return 0
    finally:
        if kiwix_proc is not None:
            kiwix_proc.terminate()


if __name__ == "__main__":
    sys.exit(main())
