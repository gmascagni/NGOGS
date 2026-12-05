# AEGIS — Ultimate Know How Guide (Off-Grid Emergency AI Station)

**AEGIS** is a portable, air-gapped emergency knowledge appliance stored on NVMe/SSD (`D:\`) that runs 100% offline with zero internet, zero cloud APIs, and zero accounts.

## What Is Included
- **Instant Full-Text Library Search:** Local search across **35+ verified PDFs (17,000+ pages)** of trauma, primary healthcare, water purification, solar/hydro/wind power, farming, blacksmithing, and radio manuals, paired with **25+ Kiwix ZIM encyclopedias** (Wikipedia, WikiMed, Wiktionary, iFixit, Appropedia, StackExchange).
- **Local AI & Photo Field Triage:** Offline LLM chat with automatic manual passage citations, plus webcam/photo diagnosis (`Qwen2.5-VL-7B`, with a strict *"never eat based on photo/AI"* foraging guardrail).
- **30-Second Playbooks & Field Calculators:** Single-source EPA/CDC water chlorination, WHO ORS mixing, off-grid solar sizing, half-wave dipole antennas, altitude boiling/canning, and natural Kokoro/Piper hands-free voice readouts.
- **Break-Glass Zero-Server Mode:** [PLAYBOOKS_OFFLINE.html](./PLAYBOOKS_OFFLINE.html) requires zero JavaScript and zero server; opening [index.html](./index.html) via `file://` keeps playbooks, calculators, and checklists working cleanly.

---

## Hardware & Storage Needs
- **CPU / RAM:** Any x64/ARM64 Windows, Linux, or macOS laptop. Minimum **8 GB RAM** (runs 3B chat + library); **16 GB+ RAM** (or GPU VRAM) recommended for `Qwen2.5-7B` / `Qwen2.5-VL-7B`.
- **Storage (`D:\`):** ~65 GB for core runtimes, PDFs, models, Wiktionary, iFixit, WikiMed, StackExchange, and top Wikipedia articles; ~350 GB if adding full illustrated Khan Academy (`167 GB`) + Wikipedia Maxi (`118 GB`).
- **Software Dependencies:** Bundled portably inside `portable_apps/` (`Python 3.12.10`, `kiwix-serve 3.8.2`, `llamafile` / `llama-server`, `aria2c`, `Kokoro-82M` / `Piper` voices). On Windows, Smart App Control blocks unsigned `llama.cpp` binaries (`win_cuda_llamacpp/`), so Windows uses bundled `llamafile.exe` (`:8081`) or signed **LM Studio (`:1234`) / Ollama (`:11434`)** via **⚙️ AI & Voice**.

---

## First Boot
- **Windows:** Double-click `START_WINDOWS.bat` → opens `http://127.0.0.1:8000/`.
- **Linux / macOS:** Run `./START_LINUX_MAC.sh` → opens `http://127.0.0.1:8000/`.
- **Household Wi-Fi / Hotspot (Phones/Tablets):** Run `START_LAN_HOTSPOT.bat` (or `START_LAN_HOTSPOT.sh`), confirm the security prompt (`YES`), and scan the terminal QR code on a trusted private hotspot. *Warning: LAN users can browse saved triage photos/cases.*
- **No-Server Fallback:** See [BREAK_GLASS_README.md](./BREAK_GLASS_README.md) or open [PLAYBOOKS_OFFLINE.html](./PLAYBOOKS_OFFLINE.html) directly.

---

## Updating & Verifying the Drive
Run one command after adding PDFs, ZIMs, or editing playbooks:

- **Windows:** Double-click `UPDATE_AND_VERIFY.bat`
- **CLI / Cross-Platform:** `python -B scripts/update_and_verify.py --root D:\`

This rebuilds the FTS5 PDF index, refreshes `archives/catalog_status.js`, updates `archives/checksums.sha256` (skipping active `.aria2` downloads), verifies `<= 50 MB` files (`--full` for all ZIMs/weights), and prints an `ADDED / MODIFIED / REMOVED` report.

### Tamper Detection (Detached Ed25519 Signature)
Because `archives/checksums.sha256` lives on the portable drive, it detects disk bit-rot only unless paired with a detached signature whose private signing key is kept off-drive (for example on a separate read-only USB stick):

```powershell
python -B verify_integrity.py --root D:\ --quick --verify-signature archives\checksums.sha256.sig --pubkey <path-to-ed25519.pub>
```

---

## Architecture Decision (Custom Server vs. N.O.M.A.D., Item 26)
AEGIS keeps lightweight single-file `aegis_server.py` as its primary runtime because it unifies 17,000-page full-text RAG, magic-byte-validated photo triage, loopback SSRF controls, and offline neural TTS (`Kokoro-82M`/`Piper`) without Docker or container overhead on Windows/Linux/macOS exFAT drives. At the same time, [PLAYBOOKS_OFFLINE.html](./PLAYBOOKS_OFFLINE.html), `assets/js/playbooks-data.js`, and `assets/js/calculators.js` remain cleanly decoupled with zero backend dependencies so they can be dropped directly as a static module into multi-service offline stacks such as N.O.M.A.D.
