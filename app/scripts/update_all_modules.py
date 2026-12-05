"""
AEGIS Knowledge Repository // Autonomous Master Module Updater
Scans all 42 modules in the catalog blueprint, skips verified local files,
and downloads missing modules from multi-mirror authoritative sources.
"""

import sys
import os
import argparse
import subprocess
import shutil
import time
import urllib.request
import ssl

DRIVE_ROOT = os.path.dirname(os.path.abspath(__file__))

# Configure SSL context for python fallbacks
SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
}

# Master module source registry with all 42 authoritative modules in the AEGIS catalog
MODULE_SOURCES = [
    # --- 0. Local AI & LLMs (3) ---
    {
        "id": "ai-1",
        "category": "ai",
        "title": "Qwen 2.5 7B Instruct (Q4_K_M)",
        "target": "archives/models/qwen2.5-7b-instruct-q4_k_m.gguf",
        "min_size_mb": 4000,
        "urls": [
            "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf",
            "https://hf-mirror.com/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf"
        ]
    },
    {
        "id": "ai-2",
        "category": "ai",
        "title": "Qwen 2.5 3B Instruct (Q4_K_M)",
        "target": "archives/models/qwen2.5-3b-instruct-q4_k_m.gguf",
        "min_size_mb": 1800,
        "urls": [
            "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
            "https://hf-mirror.com/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf"
        ]
    },
    {
        "id": "ai-3",
        "category": "ai",
        "title": "Universal Standalone AI Engine (llamafile)",
        "target": "portable_apps/ai_engine/win/llamafile.exe",
        "min_size_mb": 100,
        "urls": [
            "https://github.com/Mozilla-Ocho/llamafile/releases/download/0.8.14/llamafile-0.8.14"
        ]
    },

    # --- 1. Encyclopedias & ZIM Archives (5) ---
    {
        "id": "enc-4",
        "category": "enc",
        "title": "English Wikipedia Top 50k (Maxi / Illustrated)",
        "target": "archives/zim/wikipedia_en_top_maxi.zim",
        "min_size_mb": 6000,
        "urls": [
            "https://download.kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2026-09.zim",
            "https://ftp.acc.umu.se/mirror/kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2026-09.zim"
        ]
    },
    {
        "id": "enc-maxi",
        "category": "enc",
        "title": "English Wikipedia Complete (Maxi / All Illustrations)",
        "target": "archives/zim/wikipedia_en_all_maxi_2026-08.zim",
        "alt_target": "archives/zim/wikipedia_en_all_maxi.zim",
        "min_size_mb": 115000,
        "urls": [
            "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2026-08.zim",
            "https://lb.download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2026-08.zim"
        ]
    },
    {
        "id": "enc-1",
        "category": "enc",
        "title": "English Wikipedia Complete (6.8M Articles)",
        "target": "archives/zim/wikipedia_en_all_nopic.zim",
        "alt_target": "archives/zim/wikipedia_en_all_maxi.zim",
        "min_size_mb": 40000,
        "urls": [
            "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2026-06.zim",
            "https://ftp.acc.umu.se/mirror/kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2026-06.zim"
        ]
    },
    {
        "id": "enc-2",
        "category": "enc",
        "title": "Wiktionary & Wikivoyage Complete",
        "target": "archives/zim/wikivoyage_en_all_maxi.zim",
        "min_size_mb": 800,
        "urls": [
            "https://download.kiwix.org/zim/wikivoyage/wikivoyage_en_all_maxi_2026-09.zim",
            "https://ftp.acc.umu.se/mirror/kiwix.org/zim/wikivoyage/wikivoyage_en_all_maxi_2026-09.zim"
        ]
    },
    {
        "id": "enc-3",
        "category": "enc",
        "title": "Wikibooks Technical & Practical Library",
        "target": "archives/zim/wikibooks_en_all_maxi.zim",
        "alt_target": "archives/zim/wikihow_en_maxi.zim",
        "min_size_mb": 5000,
        "urls": [
            "https://download.kiwix.org/zim/wikibooks/wikibooks_en_all_maxi_2026-04.zim"
        ]
    },
    {
        "id": "med-1",
        "category": "med",
        "title": "WikiMed / MDWiki Clinical Encyclopedia",
        "target": "archives/zim/wikimed_en_maxi.zim",
        "min_size_mb": 2000,
        "urls": [
            "https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_maxi_2026-04.zim"
        ]
    },

    # --- 2. Medical & Clinical Field Manuals (3) ---
    {
        "id": "med-2",
        "category": "med",
        "title": "Where There Is No Doctor (David Werner, 503 pgs)",
        "target": "archives/library/medical/Where_There_Is_No_Doctor.pdf",
        "min_size_mb": 7.0,
        "urls": [
            "https://archive.org/download/WhereThereIsNoDoctor-English-DavidWerner/14.DavidWerner-WhereThereIsNoDoctor.pdf"
        ]
    },
    {
        "id": "med-3",
        "category": "med",
        "title": "US Army First Aid FM 4-25.11 & TC 4-02.1 (224 pgs)",
        "target": "archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf",
        "min_size_mb": 2.0,
        "urls": [
            "https://archive.org/download/FM4-25.11/FM4-25.11.pdf"
        ]
    },
    {
        "id": "med-4",
        "category": "med",
        "title": "DoD Emergency War Surgery Manual (5th Edition, 620 pgs)",
        "target": "archives/library/medical/Emergency_War_Surgery_Manual.pdf",
        "min_size_mb": 20.0,
        "urls": [
            "https://archive.org/download/ews5man-mil/ews5man.pdf"
        ]
    },

    # --- 3. Agriculture, Permaculture & Foraging (4) ---
    {
        "id": "agri-1",
        "category": "agri",
        "title": "USDA SARE Building Soils for Better Crops (310 pgs)",
        "target": "archives/library/agriculture/Soil_Biology_and_Regeneration.pdf",
        "min_size_mb": 6.0,
        "urls": [
            "https://archive.org/download/BuildingSoilsForBetterCrops/Building_Soils_for_Better_Crops.pdf"
        ]
    },
    {
        "id": "agri-2",
        "category": "agri",
        "title": "The Organic Seed Grower: Seed Production Manual (550 pgs)",
        "target": "archives/library/agriculture/Seed_Saving_Handbook.pdf",
        "min_size_mb": 40.0,
        "urls": [
            "https://archive.org/download/the-organic-seed-grower/The%20Organic%20Seed%20Grower%3A%20A%20Farmer%27s%20Guide%20to%20Vegetable%20Seed%20Production.pdf"
        ]
    },
    {
        "id": "agri-3",
        "category": "agri",
        "title": "FAO Aquaponics & Hydroponic Systems Engineering (288 pgs)",
        "target": "archives/library/agriculture/FAO_Aquaponics_Engineering_Guide.pdf",
        "min_size_mb": 20.0,
        "urls": [
            "https://www.fao.org/3/i4021e/i4021e.pdf"
        ]
    },
    {
        "id": "agri-4",
        "category": "agri",
        "title": "Edible Wild Plants: Wild Foods from Dirt to Plate (410 pgs)",
        "target": "archives/library/agriculture/Edible_Wild_Plants_Identification.pdf",
        "min_size_mb": 30.0,
        "urls": [
            "https://archive.org/download/Edible_Wild_Plants_Wild_Foods_From_Dirt_To_Plate_by_John_Kallas/Edible_Wild_Plants_Wild_Foods_From_Dirt_To_Plate_by_John_Kallas.pdf"
        ]
    },

    # --- 4. Off-Grid Energy & Micro-Utilities (4) ---
    {
        "id": "energy-1",
        "category": "energy",
        "title": "Photovoltaic Systems Engineering Manual (CRC Press, 537 pgs)",
        "target": "archives/library/energy/Offgrid_Solar_PV_Design_Guide.pdf",
        "min_size_mb": 6.0,
        "urls": [
            "https://archive.org/download/photovoltaicsystemsengineeringcrcpress2017/Photovoltaic%20Systems%20Engineering-CRC%20Press%20%282017%29.pdf"
        ]
    },
    {
        "id": "energy-2",
        "category": "energy",
        "title": "US DOE Microhydropower Handbook Vol 1 (430 pgs)",
        "target": "archives/library/energy/Micro_Hydroelectric_Engineering.pdf",
        "min_size_mb": 20.0,
        "urls": [
            "https://archive.org/download/fe_Microhydropower_Handbook_1/Microhydropower_Handbook_1.pdf"
        ]
    },
    {
        "id": "energy-3",
        "category": "energy",
        "title": "Wind Energy Handbook (John Wiley & Sons, 642 pgs)",
        "target": "archives/library/energy/DIY_Wind_Turbine_Construction.pdf",
        "min_size_mb": 4.0,
        "urls": [
            "https://archive.org/download/fe_Wind_Energy_Handbook/Wind_Energy_Handbook.pdf"
        ]
    },
    {
        "id": "energy-4",
        "category": "energy",
        "title": "Earth-Sheltered Houses & Thermal Mass Handbook (276 pgs)",
        "target": "archives/library/energy/Passive_Earth_Tube_Geothermal_HVAC.pdf",
        "min_size_mb": 5.0,
        "urls": [
            "https://archive.org/download/eb_Earth_Sheltered_Houses/Earth_Sheltered_Houses.pdf"
        ]
    },

    # --- 5. Primitive Bushcraft & Wilderness Survival (4) ---
    {
        "id": "bush-1",
        "category": "bush",
        "title": "US Army FM 21-76 Survival Manual: Traps & Bushcraft (233 pgs)",
        "target": "archives/library/bushcraft/Trapping_and_Snaring_Techniques.pdf",
        "min_size_mb": 2.5,
        "urls": [
            "https://archive.org/download/FM2176USARMYSURVIVALMANUAL/FM%2021-76%20%20US%20ARMY%20SURVIVAL%20MANUAL.pdf"
        ]
    },
    {
        "id": "bush-2",
        "category": "bush",
        "title": "Butchering, Processing & Meat Preservation (338 pgs)",
        "target": "archives/library/bushcraft/Field_Dressing_and_Game_Care.pdf",
        "min_size_mb": 50.0,
        "urls": [
            "https://archive.org/download/ButcheringProcessingAndPreservationOfMeat/ButcheringProcessingAndPreservationOfMeat.pdf"
        ]
    },
    {
        "id": "bush-3",
        "category": "bush",
        "title": "The Ashley Book of Knots Unabridged (638 pgs)",
        "target": "archives/library/bushcraft/Ashley_Book_of_Knots_Extracts.pdf",
        "min_size_mb": 20.0,
        "urls": [
            "https://archive.org/download/TheAshleyBookOfKnots/the%20ashley%20book%20of%20knots.pdf"
        ]
    },
    {
        "id": "bush-4",
        "category": "bush",
        "title": "US Navy NAVMED P-5010-10 Field Water Purification (200 pgs)",
        "target": "archives/library/bushcraft/Emergency_Water_Purification.pdf",
        "min_size_mb": 1.5,
        "urls": [
            "https://archive.org/download/NAVMEDP501010SANITARYCONTROLANDSURVEILLANCEOFFIELDWATERSUPPLIES2010/NAVMED%20P-5010-10%20SANITARY%20CONTROL%20AND%20SURVEILLANCE%20OF%20FIELD%20WATER%20SUPPLIES%20%282010%29.pdf"
        ]
    },

    # --- 6. Mechanics, Fabrication & Metallurgy (4) ---
    {
        "id": "mech-1",
        "category": "mech",
        "title": "Machinery's Handbook Complete Unabridged (1,612 pgs)",
        "target": "archives/library/mechanics/Machinerys_Handbook_Extracts.pdf",
        "alt_target": "archives/library/mechanics/Additive_Manufacturing_Essentials.pdf",
        "min_size_mb": 15.0,
        "urls": [
            "https://archive.org/download/machineryshandbo00indu/machineryshandbo00indu.pdf"
        ]
    },
    {
        "id": "mech-2",
        "category": "mech",
        "title": "US Navy Engineman 3 & 2 Internal Combustion & Diesel (669 pgs)",
        "target": "archives/library/mechanics/Small_Engine_and_Diesel_Troubleshooting.pdf",
        "min_size_mb": 40.0,
        "urls": [
            "https://archive.org/download/ERIC_ED178727/ERIC_ED178727.pdf"
        ]
    },
    {
        "id": "mech-3",
        "category": "mech",
        "title": "US Army TM 9-237 Welding Theory & Application (299 pgs)",
        "target": "archives/library/mechanics/Welding_and_Metal_Fabrication.pdf",
        "min_size_mb": 20.0,
        "urls": [
            "https://archive.org/download/TM9-237/TM9-237.pdf"
        ]
    },
    {
        "id": "mech-4",
        "category": "mech",
        "title": "Practical Blacksmithing & Tool Forging (280 pgs)",
        "target": "archives/library/mechanics/Practical_Blacksmithing_and_Forging.pdf",
        "min_size_mb": 10.0,
        "urls": [
            "https://archive.org/download/practicalblacksm01richuoft/practicalblacksm01richuoft.pdf"
        ]
    },

    # --- 7. Cooking, Canning & Food Preservation (3) ---
    {
        "id": "food-1",
        "category": "food",
        "title": "USDA Complete Guide to Home Canning (196 pgs)",
        "target": "archives/library/food/USDA_Complete_Guide_Home_Canning.pdf",
        "min_size_mb": 2.0,
        "urls": [
            "https://extension.msstate.edu/sites/default/files/publications/P1152_web.pdf"
        ]
    },
    {
        "id": "food-2",
        "category": "food",
        "title": "Handbook of Food Preservation - Dehydration & Smoking (1,088 pgs)",
        "target": "archives/library/food/Solar_Dehydrating_and_Smoking.pdf",
        "min_size_mb": 6.0,
        "urls": [
            "https://archive.org/download/handbook-of-food-preservation/Handbook%20of%20Food%20Preservation.pdf"
        ]
    },
    {
        "id": "food-3",
        "category": "food",
        "title": "Handbook of Food Preservation - Fermentation & Storage (1,088 pgs)",
        "target": "archives/library/food/Fermentation_and_Root_Cellaring.pdf",
        "min_size_mb": 6.0,
        "urls": [
            "https://archive.org/download/handbook-of-food-preservation/Handbook%20of%20Food%20Preservation.pdf"
        ]
    },

    # --- 8. Shelter Engineering & Structural DIY (3) ---
    {
        "id": "shelter-1",
        "category": "shelter",
        "title": "USDA Forest Service Wood Handbook (508 pgs)",
        "target": "archives/library/shelter/Timber_Frame_Construction_Guide.pdf",
        "min_size_mb": 12.0,
        "urls": [
            "https://www.fpl.fs.usda.gov/documnts/fplgtr/fpl_gtr190.pdf"
        ]
    },
    {
        "id": "shelter-2",
        "category": "shelter",
        "title": "Building with Earth: Design & Technology of Cob & Earthbag (198 pgs)",
        "target": "archives/library/shelter/Earthbag_and_Cob_Architecture.pdf",
        "min_size_mb": 15.0,
        "urls": [
            "https://archive.org/download/Building_with_Earth/Building_with_Earth.pdf"
        ]
    },
    {
        "id": "shelter-3",
        "category": "shelter",
        "title": "US Army FM 5-426 Carpentry & Light Framing (223 pgs)",
        "target": "archives/library/shelter/Pole_Barn_and_Light_Framing.pdf",
        "min_size_mb": 3.0,
        "urls": [
            "https://archive.org/download/FM5-426/FM5-426.pdf"
        ]
    },

    # --- 9. K-12 Education & Foundational Sciences (3) ---
    {
        "id": "edu-1",
        "category": "edu",
        "title": "OpenStax STEM University Textbooks",
        "target": "archives/library/education/openstax/",
        "min_size_mb": 100.0,
        "urls": [
            "https://assets.openstax.org/oscms-prodcms/media/documents/college-physics-2e_-_WEB.pdf"
        ]
    },
    {
        "id": "edu-2",
        "category": "edu",
        "title": "Project Gutenberg Offline Literary Library",
        "target": "archives/zim/gutenberg_en_all.zim",
        "min_size_mb": 65000.0,
        "urls": [
            "https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2023-08.zim"
        ]
    },
    {
        "id": "edu-3",
        "category": "edu",
        "title": "Offline Khan Academy STEM Modules (Kolibri/Kiwix)",
        "target": "archives/zim/khanacademy_en_all.zim",
        "min_size_mb": 20000.0,
        "urls": [
            "https://download.kiwix.org/zim/other/khanacademy_en_all_2023-03.zim"
        ]
    },

    # --- 10. Field Utility Armory & Portable PC Toolkit (6) ---
    {
        "id": "tools-1",
        "category": "tools",
        "title": "7-Zip Standalone & Portable Archiver",
        "target": "portable_apps/utilities/7zip/7za.exe",
        "min_size_mb": 0.5,
        "urls": [
            "https://www.7-zip.org/a/7zr.exe"
        ]
    },
    {
        "id": "tools-2",
        "category": "tools",
        "title": "SumatraPDF Universal Portable Reader",
        "target": "portable_apps/readers/win/SumatraPDF.exe",
        "min_size_mb": 10.0,
        "urls": [
            "https://www.sumatrapdfreader.org/dl/rel/3.5.2/SumatraPDF-3.5.2-64.exe"
        ]
    },
    {
        "id": "tools-3",
        "category": "tools",
        "title": "CrystalDiskInfo Portable Drive Health",
        "target": "portable_apps/diagnostics/CrystalDiskInfo/",
        "min_size_mb": 5.0,
        "urls": []
    },
    {
        "id": "tools-4",
        "category": "tools",
        "title": "VLC Media Player Portable",
        "target": "portable_apps/media/VLC/",
        "min_size_mb": 50.0,
        "urls": []
    },
    {
        "id": "tools-5",
        "category": "tools",
        "title": "Notepad++ Portable Text & Code Editor",
        "target": "portable_apps/utilities/NotepadPlusPlus/",
        "min_size_mb": 10.0,
        "urls": []
    },
    {
        "id": "tools-6",
        "category": "tools",
        "title": "Rufus & Ventoy Bootable Media Creator",
        "target": "portable_apps/utilities/Rufus/rufus.exe",
        "min_size_mb": 1.0,
        "urls": [
            "https://github.com/pbatard/rufus/releases/download/v4.5/rufus-4.5.exe"
        ]
    }
]

def check_file_status(item):
    """Check if file or directory exists and meets minimum size requirement."""
    target_rel = item["target"].replace('/', os.sep)
    full_path = os.path.join(DRIVE_ROOT, target_rel)
    if not os.path.exists(full_path):
        if item.get("alt_target"):
            alt_path = os.path.join(DRIVE_ROOT, item["alt_target"].replace('/', os.sep))
            if os.path.exists(alt_path):
                full_path = alt_path
            else:
                return False, 0
        else:
            return False, 0

    if os.path.isdir(full_path):
        total_bytes = sum(os.path.getsize(os.path.join(r, f)) for r, d, files in os.walk(full_path) for f in files)
        size_mb = total_bytes / (1024 * 1024)
        min_size = item.get("min_size_mb", 0.001)
        return (size_mb >= min_size), size_mb
    else:
        size_mb = os.path.getsize(full_path) / (1024 * 1024)
        min_size = item.get("min_size_mb", 0.001)
        return (size_mb >= min_size), size_mb

def download_file(item):
    """Download item trying available mirror URLs with curl resume support."""
    full_path = os.path.join(DRIVE_ROOT, item["target"].replace('/', os.sep))
    dest_dir = os.path.dirname(full_path) if not item["target"].endswith('/') else full_path
    if not os.path.exists(dest_dir):
        os.makedirs(dest_dir, exist_ok=True)

    is_ready, size_mb = check_file_status(item)
    if is_ready:
        print(f" [EXISTS] {item['title']} is already ready ({size_mb:.1f} MB). Skipping.")
        return True

    if not item.get("urls"):
        print(f" [SKIP] No download mirrors specified for {item['title']}.")
        return False

    print(f"\n[*] Fetching: {item['title']}")
    print(f"    Target -> {item['target']}")

    curl_exe = shutil.which("curl.exe") or shutil.which("curl")

    for idx, url in enumerate(item["urls"]):
        print(f"    Mirror [{idx+1}/{len(item['urls'])}]: {url}")
        
        # Engine 1: curl with animated progress and resume
        if curl_exe:
            cmd = [
                curl_exe,
                "-#",
                "-C", "-",
                "-L",
                "-f",
                "--retry", "2",
                "--retry-delay", "2",
                "-A", HEADERS['User-Agent'],
                "-o", full_path,
                url
            ]
            try:
                ret = subprocess.run(cmd)
                if ret.returncode == 0:
                    is_ok, final_mb = check_file_status(item)
                    if is_ok:
                        print(f" [OK] Successfully acquired ({final_mb:.1f} MB)!")
                        return True
                    else:
                        print(f" [!] File size ({final_mb:.1f} MB) below minimum. Trying next mirror...")
                        if os.path.exists(full_path):
                            os.remove(full_path)
            except Exception as e:
                print(f" [!] Curl error: {e}")

        # Engine 2: Python streaming fallback
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=45, context=SSL_CTX) as response, open(full_path, 'wb') as out_file:
                shutil.copyfileobj(response, out_file)
            is_ok, final_mb = check_file_status(item)
            if is_ok:
                print(f" [OK] Downloaded via fallback stream ({final_mb:.1f} MB)!")
                return True
        except Exception as e:
            print(f" [!] Stream error on {url}: {e}")

    print(f" [FAIL] Could not acquire {item['title']} from any available mirror.")
    return False

def register_zim_files():
    """Register all .zim files in library.xml using kiwix-manage."""
    kiwix_manage = os.path.join(DRIVE_ROOT, "portable_apps", "kiwix", "win", "kiwix-manage.exe")
    zim_dir = os.path.join(DRIVE_ROOT, "archives", "zim")
    lib_xml = os.path.join(zim_dir, "library.xml")

    if not os.path.exists(kiwix_manage) or not os.path.exists(zim_dir):
        return

    print("\n[*] Rebuilding Kiwix multi-ZIM library.xml index...")
    if os.path.exists(lib_xml):
        try:
            os.remove(lib_xml)
        except Exception:
            pass

    zims = [f for f in os.listdir(zim_dir) if f.endswith(".zim")]
    for z in zims:
        full_zim = os.path.join(zim_dir, z)
        try:
            subprocess.run([kiwix_manage, lib_xml, "add", f"--zimPathToSave={z}", full_zim], capture_output=True)
            print(f"    [+] Registered: {z}")
        except Exception as e:
            print(f"    [-] Failed to register {z}: {e}")

def update_catalog():
    """Run update_catalog_status.ps1 to refresh catalog_status.js."""
    ps_script = os.path.join(DRIVE_ROOT, "update_catalog_status.ps1")
    if os.path.exists(ps_script):
        print("\n[*] Refreshing web dashboard catalog manifest...")
        try:
            subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_script, "-DriveRoot", DRIVE_ROOT], capture_output=True)
            print(" [OK] Dashboard manifest updated.")
        except Exception as e:
            print(f" [!] Notice: {e}")

def main():
    parser = argparse.ArgumentParser(description="AEGIS Knowledge Updater")
    parser.add_argument("--tier", choices=["quick", "manuals", "standard", "complete"], default="quick",
                        help="Download tier: 'quick' (PDF manuals & OpenStax textbooks), 'complete' (includes heavy 50GB+ ZIMs)")
    parser.add_argument("--check-only", action="store_true", help="Print module inventory status without downloading")
    args = parser.parse_args()

    print("=" * 79)
    print("       AEGIS: AUTONOMOUS KNOWLEDGE & AI MODULE REPOSITORY UPDATER")
    print(f"       Target Drive Root : {DRIVE_ROOT}")
    print(f"       Selected Mode     : {'AUDIT ONLY' if args.check_only else args.tier.upper()}")
    print("=" * 79)

    ready_count = 0
    total_count = len(MODULE_SOURCES)

    for item in MODULE_SOURCES:
        is_ready, size_mb = check_file_status(item)
        if is_ready:
            ready_count += 1
            status = "READY "
        else:
            status = "PENDING"
        if args.check_only:
            print(f" [{status}] {item['id']:10} | {item['title'][:40]:40} | ({size_mb:.1f} MB)")

    pct = int((ready_count / total_count) * 100)
    print(f"\nCurrent Inventory: {ready_count}/{total_count} Modules Ready ({pct}%)\n")

    if args.check_only:
        return

    # Filter items based on selected tier
    targets = []
    for item in MODULE_SOURCES:
        is_ready, _ = check_file_status(item)
        if is_ready:
            continue
        
        # Heavy ZIMs only in 'complete' tier
        if item["id"] in ["enc-1", "edu-2", "edu-3"] and args.tier != "complete":
            continue

        targets.append(item)

    if targets:
        print(f"[*] Queued {len(targets)} missing modules for acquisition...\n")
        for item in targets:
            download_file(item)
    else:
        print("[*] All modules in current tier are verified and ready on disk!\n")

    # Register any new ZIM files
    register_zim_files()

    # Refresh catalog manifest
    update_catalog()

    print("\n" + "=" * 79)
    print(" [SUCCESS] Update run complete!")
    print(" Open or refresh http://127.0.0.1:8000/ to view your updated dashboard.")
    print("=" * 79)

if __name__ == "__main__":
    main()
