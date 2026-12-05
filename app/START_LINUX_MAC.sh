#!/usr/bin/env bash
# ==============================================================================
# AEGIS // Air-Gapped Knowledge & AI Station Master Launcher (Linux & macOS)
# Multi-OS Portable USB Cold-Storage Appliance
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
AMBER='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}===============================================================================${NC}"
echo -e "${GREEN}                AEGIS: AIR-GAPPED KNOWLEDGE & AI STATION${NC}"
echo -e "               Multi-OS Portable USB Cold-Storage Appliance"
echo -e "${BLUE}===============================================================================${NC}\n"

# Detect OS
OS_TYPE="$(uname -s)"
ARCH_TYPE="$(uname -m)"
echo -e "[*] Host Operating System: ${GREEN}${OS_TYPE} (${ARCH_TYPE})${NC}"
echo -e "[*] Drive Root Path: ${SCRIPT_DIR}"

# Calculate sensible CPU thread limit (leave 1-2 cores free for host OS responsiveness)
if command -v nproc >/dev/null 2>&1; then
    NUM_CORES=$(nproc)
elif command -v sysctl >/dev/null 2>&1; then
    NUM_CORES=$(sysctl -n hw.ncpu)
else
    NUM_CORES=4
fi

THREADS=$(( NUM_CORES > 2 ? NUM_CORES - 1 : 1 ))
echo -e "[*] Allocating ${THREADS} CPU inference threads."

KIWIX_PID=""
LLAMA_PID=""
SERVER_PID=""

cleanup() {
    echo -e "\n${AMBER}[*] Shutting down AEGIS background services...${NC}"
    if [ -n "${KIWIX_PID}" ]; then kill "${KIWIX_PID}" 2>/dev/null || true; fi
    if [ -n "${LLAMA_PID}" ]; then kill "${LLAMA_PID}" 2>/dev/null || true; fi
    if [ -n "${SERVER_PID}" ]; then kill "${SERVER_PID}" 2>/dev/null || true; fi
    echo -e "${GREEN}[OK] All processes safely terminated.${NC}"
    exit 0
}
trap cleanup SIGINT SIGTERM EXIT

# 1. Launch Kiwix Server
KIWIX_BIN=""
if [ "${OS_TYPE}" = "Linux" ]; then
    KIWIX_BIN="${SCRIPT_DIR}/portable_apps/kiwix/linux/kiwix-serve"
elif [ "${OS_TYPE}" = "Darwin" ]; then
    KIWIX_BIN="${SCRIPT_DIR}/portable_apps/kiwix/mac/kiwix-serve"
fi

if [ -f "${KIWIX_BIN}" ]; then
    chmod +x "${KIWIX_BIN}" 2>/dev/null || true
    echo -e "[*] Launching Kiwix Server on port 8080..."
    if [ -f "${SCRIPT_DIR}/archives/zim/library.xml" ]; then
        "${KIWIX_BIN}" --port=8080 --address=127.0.0.1 --blockexternal --nodatealiases --library "${SCRIPT_DIR}/archives/zim/library.xml" >/dev/null 2>&1 &
        KIWIX_PID=$!
    elif ls "${SCRIPT_DIR}"/archives/zim/*.zim 1>/dev/null 2>&1; then
        "${KIWIX_BIN}" --port=8080 --address=127.0.0.1 --blockexternal --nodatealiases "${SCRIPT_DIR}"/archives/zim/*.zim >/dev/null 2>&1 &
        KIWIX_PID=$!
    fi
    echo -e "${GREEN}[OK] Kiwix Server running (PID: ${KIWIX_PID})${NC}"
else
    echo -e "${AMBER}[-] Kiwix binary not found at ${KIWIX_BIN}. Skipping Kiwix daemon.${NC}"
fi

# 2. Launch Local AI Engine (prefer llama-server + Qwen2.5-VL vision model on Linux/macOS, fallback to llamafile)
LLAMA_BIN=""
IS_LLAMAFILE=0
MODEL_GGUF=""
MMPROJ_GGUF=""
VLM_GGUF="${SCRIPT_DIR}/archives/models/Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf"
VLM_MMPROJ="${SCRIPT_DIR}/archives/models/qwen2.5-vl-7b-mmproj-f16.gguf"

if [ "${OS_TYPE}" = "Linux" ]; then
    OS_AI_DIR="${SCRIPT_DIR}/portable_apps/ai_engine/linux"
elif [ "${OS_TYPE}" = "Darwin" ]; then
    OS_AI_DIR="${SCRIPT_DIR}/portable_apps/ai_engine/mac"
else
    OS_AI_DIR=""
fi

if [ -n "${OS_AI_DIR}" ]; then
    if [ -f "${OS_AI_DIR}/llama-server" ] && [ -f "${VLM_GGUF}" ] && [ -f "${VLM_MMPROJ}" ]; then
        LLAMA_BIN="${OS_AI_DIR}/llama-server"
        MODEL_GGUF="${VLM_GGUF}"
        MMPROJ_GGUF="${VLM_MMPROJ}"
    elif [ -f "${OS_AI_DIR}/llamafile" ]; then
        LLAMA_BIN="${OS_AI_DIR}/llamafile"
        IS_LLAMAFILE=1
    elif [ -f "${OS_AI_DIR}/llama-server" ]; then
        LLAMA_BIN="${OS_AI_DIR}/llama-server"
    fi
fi

# Search for GGUF weights if not already pinned to Qwen2.5-VL
if [ -z "${MODEL_GGUF}" ]; then
    for candidate in \
        "${SCRIPT_DIR}/archives/models/qwen2.5-7b-instruct-q4_k_m.gguf" \
        "${SCRIPT_DIR}/archives/models/llama-3.1-8b-instruct-q4_k_m.gguf" \
        "${SCRIPT_DIR}/archives/models/qwen2.5-3b-instruct-q4_k_m.gguf"; do
        if [ -f "${candidate}" ]; then
            MODEL_GGUF="${candidate}"
            break
        fi
    done
fi

if [ -f "${LLAMA_BIN}" ] && [ -n "${MODEL_GGUF}" ]; then
    chmod +x "${LLAMA_BIN}" 2>/dev/null || true
    echo -e "[*] Starting AI engine ($(basename "${LLAMA_BIN}")) with model $(basename "${MODEL_GGUF}")..."
    if [ "${IS_LLAMAFILE}" -eq 1 ]; then
        "${LLAMA_BIN}" \
            --server \
            -m "${MODEL_GGUF}" \
            --host 127.0.0.1 \
            --port 8081 \
            -c 4096 \
            --threads "${THREADS}" \
            --nobrowser >/dev/null 2>&1 &
    else
        CTX_SIZE=4096
        MMPROJ_ARGS=""
        if [ -n "${MMPROJ_GGUF}" ]; then
            CTX_SIZE=8192
            MMPROJ_ARGS="--mmproj ${MMPROJ_GGUF}"
        fi
        if [ -n "${MMPROJ_GGUF}" ]; then
            LD_LIBRARY_PATH="${OS_AI_DIR}${LD_LIBRARY_PATH:+:${LD_LIBRARY_PATH}}" \
            DYLD_LIBRARY_PATH="${OS_AI_DIR}${DYLD_LIBRARY_PATH:+:${DYLD_LIBRARY_PATH}}" \
            "${LLAMA_BIN}" \
                -m "${MODEL_GGUF}" \
                --mmproj "${MMPROJ_GGUF}" \
                --host 127.0.0.1 \
                --port 8081 \
                -c "${CTX_SIZE}" \
                --threads "${THREADS}" \
                --mlock >/dev/null 2>&1 &
        else
            LD_LIBRARY_PATH="${OS_AI_DIR}${LD_LIBRARY_PATH:+:${LD_LIBRARY_PATH}}" \
            DYLD_LIBRARY_PATH="${OS_AI_DIR}${DYLD_LIBRARY_PATH:+:${DYLD_LIBRARY_PATH}}" \
            "${LLAMA_BIN}" \
                -m "${MODEL_GGUF}" \
                --host 127.0.0.1 \
                --port 8081 \
                -c "${CTX_SIZE}" \
                --threads "${THREADS}" \
                --mlock >/dev/null 2>&1 &
        fi
    fi
    LLAMA_PID=$!
    echo -e "${GREEN}[OK] AI Inference runtime running on http://127.0.0.1:8081 (PID: ${LLAMA_PID})${NC}"
else
    echo -e "${AMBER}[-] AI runtime or model weights missing. AI daemon idling.${NC}"
fi

# 3. Launch Local HTTP Web Portal & Browser
PORTAL_URL="http://localhost:8000/index.html"
if command -v python3 >/dev/null 2>&1; then
    if [ -f "${SCRIPT_DIR}/aegis_server.py" ]; then
        echo -e "[*] Starting AEGIS Portal and Triage server on port 8000 via python3..."
        python3 "${SCRIPT_DIR}/aegis_server.py" >/dev/null 2>&1 &
    else
        echo -e "[*] Starting local HTTP server on port 8000 via python3..."
        python3 -m http.server 8000 --directory "${SCRIPT_DIR}" >/dev/null 2>&1 &
    fi
    SERVER_PID=$!
elif command -v python >/dev/null 2>&1; then
    if [ -f "${SCRIPT_DIR}/aegis_server.py" ]; then
        echo -e "[*] Starting AEGIS Portal and Triage server on port 8000 via python..."
        python "${SCRIPT_DIR}/aegis_server.py" >/dev/null 2>&1 &
    else
        echo -e "[*] Starting local HTTP server on port 8000 via python..."
        python -m SimpleHTTPServer 8000 >/dev/null 2>&1 &
    fi
    SERVER_PID=$!
else
    PORTAL_URL="file://${SCRIPT_DIR}/index.html"
    echo -e "${AMBER}[-] Python not found. Opening direct file:// interface.${NC}"
fi

sleep 1

# Open Default Browser
if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${PORTAL_URL}" >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
    open "${PORTAL_URL}" >/dev/null 2>&1 &
fi

echo -e "\n${BLUE}===============================================================================${NC}"
echo -e "${GREEN}[SUCCESS] AEGIS Station is live!${NC}"
echo -e " - Dashboard Portal: ${GREEN}${PORTAL_URL}${NC}"
echo -e " - Kiwix Server:     ${GREEN}http://127.0.0.1:8080${NC}"
echo -e " - Local AI API:     ${GREEN}http://127.0.0.1:8081/v1/chat/completions${NC}"
echo -e "${BLUE}===============================================================================${NC}"
echo -e "Press [Ctrl+C] to stop all daemons and exit.\n"

# Keep script running to maintain daemons
wait
