#!/usr/bin/env bash
# ==============================================================================
# AEGIS Knowledge & AI Model Acquisition Script
# Uses aria2c for multi-connection accelerated & resumable downloads
# ==============================================================================

set -euo pipefail

DEST_ZIM="/data/zim"
DEST_MODELS="/data/models/ollama"
DEST_LIB="/data/library"

mkdir -p "${DEST_ZIM}" "${DEST_MODELS}" "${DEST_LIB}"/{medical,engineering,mechanical,agriculture,comms,general}

GREEN='\033[0;32m'
BLUE='\033[0;34m'
AMBER='\033[0;33m'
NC='\033[0m'

download_file() {
    local url="$1"
    local dest_dir="$2"
    local filename="$3"

    echo -e "${BLUE}[DOWNLOADING]${NC} ${filename} from ${url}..."
    if command -v aria2c &> /dev/null; then
        aria2c -x 16 -s 16 -k 1M -c --dir="${dest_dir}" -o "${filename}" "${url}"
    else
        wget -c -O "${dest_dir}/${filename}" "${url}"
    fi
}

usage() {
    echo "Usage: $0 [OPTION]"
    echo "Options:"
    echo "  --tier-starter   (~30 GB): WikiMed, WikiHow, Top Wikipedia, Emergency PDFs, Llama-3.1 8B"
    echo "  --tier-standard  (~128 GB): WikiMed, WikiHow, Wikipedia (NoPic), Gutenberg, Maps, Models"
    echo "  --tier-complete  (~500 GB+): Full Wikipedia Maxi, Full Gutenberg, All ZIMs, 8B & 14B Models"
    echo "  --models-only    Pull only the quantized local LLM weights (Llama 3.1 8B / Qwen 2.5)"
    echo "  --medical-only   Pull medical packages (WikiMed, austere clinical PDFs)"
    exit 1
}

# 1. Base Core Technical PDFs (Always Acquired)
download_core_pdfs() {
    echo -e "${GREEN}==> Downloading Essential Survival & Field Manuals...${NC}"
    
    # Hesperian Where There Is No Doctor (austere healthcare)
    download_file "https://hesperian.org/wp-content/uploads/pdf/en_wtnd_2022/wtnd_2022_complete.pdf" \
        "${DEST_LIB}/medical" "Where_There_Is_No_Doctor.pdf" || true

    # US Army First Aid FM 4-25.11
    download_file "https://www.usuhs.edu/sites/default/files/2023-08/fm4-25.11.pdf" \
        "${DEST_LIB}/medical" "US_Army_First_Aid_FM_4-25.11.pdf" || true

    # US Army Map Reading & Land Navigation FM 3-25.26
    download_file "https://www.trngcmd.marines.mil/Portals/207/Docs/wtbn/Land%20Navigation/FM%203-25.26.pdf" \
        "${DEST_LIB}/comms" "US_Army_Map_Reading_Land_Navigation_FM_3-25.26.pdf" || true

    # USDA Complete Guide to Home Canning
    download_file "https://nchfp.uga.edu/publications/usda/GUIDE01_HomeCan_rev0715.pdf" \
        "${DEST_LIB}/agriculture" "USDA_Complete_Guide_Home_Canning.pdf" || true
}

# 2. Local AI Models
download_ai_models() {
    echo -e "${GREEN}==> Pulling Offline AI Models via Ollama Engine...${NC}"
    if command -v ollama &> /dev/null; then
        echo "Pulling Llama-3.1-8B Instruct (Q4_K_M)..."
        ollama pull llama3.1:8b-instruct-q4_K_M
        echo "Pulling Qwen-2.5-7B Instruct (Q4_K_M - CPU friendly)..."
        ollama pull qwen2.5:7b-instruct-q4_K_M
    else
        echo -e "${AMBER}Ollama binary not found in PATH. Make sure build_survival_drive.sh has run.${NC}"
    fi
}

# 3. Kiwix ZIM Packages
download_medical_zim() {
    echo -e "${GREEN}==> Downloading WikiMed (Clinical Medicine ZIM)...${NC}"
    # WikiMed English Maxi (with clinical images) ~2.2 GB
    download_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_maxi_2024-06.zim" \
        "${DEST_ZIM}" "wikimed_en_maxi.zim"
}

download_wikihow_zim() {
    echo -e "${GREEN}==> Downloading WikiHow (Illustrated Practical ZIM)...${NC}"
    # WikiHow English Maxi ~7.5 GB
    download_file "https://download.kiwix.org/zim/wikihow/wikihow_en_maxi_2024-05.zim" \
        "${DEST_ZIM}" "wikihow_en_maxi.zim"
}

download_wikipedia_top() {
    echo -e "${GREEN}==> Downloading English Wikipedia Top 50k Articles (Maxi)...${NC}"
    # Top 50,000 articles with images ~6.5 GB
    download_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2024-06.zim" \
        "${DEST_ZIM}" "wikipedia_en_top_maxi.zim"
}

download_wikipedia_nopic() {
    echo -e "${GREEN}==> Downloading Full English Wikipedia (NoPic - Full Text)...${NC}"
    # Full 6.8 million articles, text-only ~55 GB
    download_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2024-06.zim" \
        "${DEST_ZIM}" "wikipedia_en_all_nopic.zim"
}

download_wikipedia_maxi() {
    echo -e "${GREEN}==> Downloading Full English Wikipedia (Maxi - Full Text + All Images)...${NC}"
    # Full 6.8 million articles + high-res images ~105 GB
    download_file "https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2024-06.zim" \
        "${DEST_ZIM}" "wikipedia_en_all_maxi.zim"
}

download_gutenberg() {
    echo -e "${GREEN}==> Downloading Project Gutenberg ZIM...${NC}"
    # Project Gutenberg all books ~65 GB
    download_file "https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2024-04.zim" \
        "${DEST_ZIM}" "gutenberg_en_all.zim"
}

# Parse Args
if [ $# -eq 0 ]; then usage; fi

case "$1" in
    --tier-starter)
        download_core_pdfs
        download_medical_zim
        download_wikihow_zim
        download_wikipedia_top
        download_ai_models
        ;;
    --tier-standard)
        download_core_pdfs
        download_medical_zim
        download_wikihow_zim
        download_wikipedia_nopic
        download_ai_models
        ;;
    --tier-complete)
        download_core_pdfs
        download_medical_zim
        download_wikihow_zim
        download_wikipedia_maxi
        download_gutenberg
        download_ai_models
        if command -v ollama &> /dev/null; then
            ollama pull qwen2.5:14b-instruct-q4_K_M || true
        fi
        ;;
    --models-only)
        download_ai_models
        ;;
    --medical-only)
        download_core_pdfs
        download_medical_zim
        ;;
    *)
        usage
        ;;
esac

echo -e "\n${GREEN}[DONE] Downloads complete! Refreshing Kiwix library index...${NC}"
systemctl restart kiwix-serve || true
