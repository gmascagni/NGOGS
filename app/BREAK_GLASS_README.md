# AEGIS Break-Glass & `file://` Offline Recovery Guide

Use this guide when **no web server, no local AI runtime, and no Kiwix server** can run on your machine (for example, on a fresh locked-down laptop or stripped rescue OS).

---

## 1. Emergency Zero-Server Fallback (`PLAYBOOKS_OFFLINE.html`)

If JavaScript is blocked or you only need life-safety steps in 5 seconds:

1. Open [PLAYBOOKS_OFFLINE.html](./PLAYBOOKS_OFFLINE.html) directly in any browser (double-click in File Explorer or open via `file://`).
2. It requires **zero server** and **zero JavaScript**, and includes:
   - Massive Hemorrhage & Trauma (`MARCH`)
   - WHO Home-Mix Oral Rehydration Solution (`ORS`)
   - EPA/CDC 6% Household Bleach Water Chlorination table (`2 drops/L`, `8 drops/gal` clear; doubled if cloudy)
   - Hypothermia core rewarming rules
   - Wound care & infection red flags
   - Generator transfer-switch CO safety & emergency RF frequencies
   - Direct relative links to the verified PDF manuals under `./archives/library/`

---

## 2. Full Portal via `file://` (No Server / No AI Mode)

You can also double-click [index.html](./index.html) directly via `file://`:

- **Works immediately with zero server or AI:**
  - **🚨 30s Playbooks** (checklists & Mermaid decision trees, persisted in `localStorage`)
  - **🧮 Calculators** (EPA/CDC Chlorination, WHO ORS, Off-Grid Solar, Half-Wave Dipole, Altitude Boiling & Canning)
  - **Catalog Filtering & Fuzzy Search** (MiniSearch over all modules, playbooks, and calculators, plus bookmarks ★)
  - **🔬 Field Triage Offline Fallback** (verified manual protocols & symptom checklists persisted locally in `localStorage`)
  - **🗂️ Offline Field Notebook** (`localStorage`)
  - **🔊 Hands-Free Voice Guide** (automatic fallback to built-in OS browser speech synthesis)
- **Requires `aegis_server.py` (`START_WINDOWS.bat` / `START_LINUX_MAC.sh`):**
  - Full-text 17,000+ page PDF search (`/api/search`), RAG manual citations (`/api/rag`), neural Kokoro/Piper WAV synthesis (`/api/tts`), and saving triage photos to disk (`/api/triage/upload`).

---

## 3. Running Integrity & Security Verification

Run the offline integrity manifest check (fast `<= 50 MB` sweep, skips large archives):

```powershell
python -B verify_integrity.py --quick --root D:\
```

Run the automated server security & safety smoke test suite:

```powershell
python -B tests\smoke.py
```

If an external SSD/HDD is asleep or spinning down, start the server with opt-in keepalive writes (`--keepalive`, disabled by default to prevent unnecessary SSD/NVMe wear):

```powershell
python aegis_server.py --keepalive
```
