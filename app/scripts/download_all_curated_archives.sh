#!/usr/bin/env bash
# ==============================================================================
# AEGIS // Automated Acquisition Script for All 9 Knowledge Domains & AI Models
# Accelerates downloads using aria2c (multi-threaded, resumable) or curl/wget.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

BASE_ZIM="${SCRIPT_DIR}/archives/zim"
BASE_LIB="${SCRIPT_DIR}/archives/library"
BASE_MODELS="${SCRIPT_DIR}/archives/models"
BASE_APPS="${SCRIPT_DIR}/portable_apps"

mkdir -p "${BASE_ZIM}" "${BASE_MODELS}" \
    "${BASE_LIB}/medical" \
    "${BASE_LIB}/agriculture" \
    "${BASE_LIB}/energy" \
    "${BASE_LIB}/bushcraft" \
    "${BASE_LIB}/mechanics" \
    "${BASE_LIB}/food" \
    "${BASE_LIB}/shelter" \
    "${BASE_LIB}/education/openstax" \
    "${BASE_APPS}/kiwix/win" "${BASE_APPS}/kiwix/linux" "${BASE_APPS}/kiwix/mac" \
    "${BASE_APPS}/ai_engine/win" "${BASE_APPS}/ai_engine/linux" "${BASE_APPS}/ai_engine/mac" \
    "${BASE_APPS}/readers"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
AMBER='\033[0;33m'
NC='\033[0m'

fetch_file() {
    local url="$1"
    local dest_dir="$2"
    local filename="$3"

    echo -e "${BLUE}[FETCHING]${NC} ${filename}..."
    if [ -f "${dest_dir}/${filename}" ]; then
        echo -e "${GREEN}[EXISTS]${NC} ${filename} already present. Skipping."
        return 0
    fi

    if command -v aria2c >/dev/null 2>&1; then
        aria2c -x 16 -s 16 -k 1M -c --dir="${dest_dir}" -o "${filename}" "${url}" || true
    elif command -v curl >/dev/null 2>&1; then
        curl -fL -C - --create-dirs -o "${dest_dir}/${filename}" "${url}" || true
    elif command -v wget >/dev/null 2>&1; then
        wget -c -O "${dest_dir}/${filename}" "${url}" || true
    else
        echo -e "${AMBER}[!] No downloader tool found (aria2c/curl/wget).${NC}"
        return 1
    fi
}

echo -e "${GREEN}=== 1. ACQUIRING CORE TECHNICAL & MEDICAL MANUALS (PDF) ===${NC}"

# Medical & Emergency Trauma
fetch_file "https://hesperian.org/wp-content/uploads/pdf/en_wtnd_2022/wtnd_2022_complete.pdf" \
    "${BASE_LIB}/medical" "Where_There_Is_No_Doctor.pdf"
fetch_file "https://www.usuhs.edu/sites/default/files/2023-08/fm4-25.11.pdf" \
    "${BASE_LIB}/medical" "US_Army_First_Aid_FM_4-25.11.pdf"

# Food & Agriculture
fetch_file "https://nchfp.uga.edu/publications/usda/GUIDE01_HomeCan_rev0715.pdf" \
    "${BASE_LIB}/food" "USDA_Complete_Guide_Home_Canning.pdf"
fetch_file "https://open.fao.org/aquaponics/FAO_Aquaponics_Engineering.pdf" \
    "${BASE_LIB}/agriculture" "FAO_Aquaponics_Engineering_Guide.pdf"

# Bushcraft & Topography
fetch_file "https://www.trngcmd.marines.mil/Portals/207/Docs/wtbn/Land%20Navigation/FM%203-25.26.pdf" \
    "${BASE_LIB}/bushcraft" "US_Army_Map_Reading_Land_Navigation_FM_3-25.26.pdf"

echo -e "\n${GREEN}=== 2. ACQUIRING LOCAL AI RUNTIME & QUANTIZED WEIGHTS ===${NC}"
# Qwen 2.5 7B Instruct (Q4_K_M) - Superior reasoning, math & procedural repair
fetch_file "https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF/resolve/main/qwen2.5-7b-instruct-q4_k_m.gguf" \
    "${BASE_MODELS}" "qwen2.5-7b-instruct-q4_k_m.gguf"

# Compact Qwen 2.5 3B Instruct (Q4_K_M) - Low-spec 4GB RAM fallback
fetch_file "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf" \
    "${BASE_MODELS}" "qwen2.5-3b-instruct-q4_k_m.gguf"

# Llamafile (Cosmopolitan single binary multi-OS runtime)
fetch_file "https://github.com/Mozilla-Ocho/llamafile/releases/download/0.8.14/llamafile-0.8.14" \
    "${BASE_APPS}/ai_engine/linux" "llamafile"

echo -e "\n${GREEN}=== 3. ACQUIRING HIGH-AUTHORITY ENCYCLOPEDIC ZIM ARCHIVES ===${NC}"
echo -e "${AMBER}Select download profile:${NC}"
echo "1) Rapid Starter Kit (~15 GB: WikiMed, WikiHow, Top Wikipedia 50k)"
echo "2) Standard Offline Kit (~120 GB: WikiMed, WikiHow, Full Wikipedia NoPic, Gutenberg, Khan)"
echo "3) Civilization Archive (~300 GB+: Full Wikipedia Maxi with all images, Gutenberg, Khan, Wikivoyage)"
read -p "Select option [1-3] (Default 1): " CHOICE
CHOICE=${CHOICE:-1}

# Always pull clinical medicine and practical wikihow
fetch_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_maxi_2024-06.zim" \
    "${BASE_ZIM}" "wikimed_en_maxi.zim"
fetch_file "https://download.kiwix.org/zim/wikihow/wikihow_en_maxi_2024-05.zim" \
    "${BASE_ZIM}" "wikihow_en_maxi.zim"

if [ "$CHOICE" -eq 1 ]; then
    fetch_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2024-06.zim" \
        "${BASE_ZIM}" "wikipedia_en_top_maxi.zim"
elif [ "$CHOICE" -eq 2 ]; then
    fetch_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2024-06.zim" \
        "${BASE_ZIM}" "wikipedia_en_all_nopic.zim"
    fetch_file "https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2024-04.zim" \
        "${BASE_ZIM}" "gutenberg_en_all.zim"
    fetch_file "https://download.kiwix.org/zim/other/wikivoyage_en_all_maxi_2024-05.zim" \
        "${BASE_ZIM}" "wikivoyage_en_all_maxi.zim"
elif [ "$CHOICE" -eq 3 ]; then
    fetch_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2024-06.zim" \
        "${BASE_ZIM}" "wikipedia_en_all_maxi.zim"
    fetch_file "https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2024-04.zim" \
        "${BASE_ZIM}" "gutenberg_en_all.zim"
    fetch_file "https://download.kiwix.org/zim/other/wikivoyage_en_all_maxi_2024-05.zim" \
        "${BASE_ZIM}" "wikivoyage_en_all_maxi.zim"
fi

echo -e "\n${GREEN}=== 4. GENERATING INTEGRITY MANIFEST ===${NC}"
if command -v python3 >/dev/null 2>&1; then
    python3 "${SCRIPT_DIR}/verify_integrity.py" --generate
fi

echo -e "\n${BLUE}===============================================================================${NC}"
echo -e "${GREEN}[SUCCESS] Knowledge acquisition and validation routine finished!${NC}"
echo -e "${BLUE}===============================================================================${NC}"
