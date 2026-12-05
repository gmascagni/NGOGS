# AEGIS — Noob's Guide to Off-Grid Survival

**Air-Gapped 3-Pane AI Workbench, 23 Categorized Field Playbooks, Offline Natural Voice Guide & 17,000+ Indexed Manual Pages.**

Live Site: https://gmascagni.github.io/NGOGS/

## Overview

When power and cellular service disappear, **AEGIS** (*Noob's Guide to Off-Grid Survival*) puts a clean 3-pane offline AI assistant, 23 step-by-step field playbooks with visual decision flowcharts, deterministic field calculators, hands-free offline voice guidance, and on-device photo diagnostics directly on your machine—with zero cloud dependency.

### Highlight Features
- **Clean 3-Pane Offline AI Workbench:** Saved multi-thread conversation history and quiet tools on the left, focused conversational AI chat in the center, and live Reference Sources (Playbooks, Calculators, PDF manual `#page=N` excerpts, and Kiwix encyclopedias) on the right.
- **23 Categorized Field Playbooks:**
  - **Medical (4):** MARCH Trauma, Severe Dehydration & WHO ORS, Hypothermia & Core Rewarming, Wound Care & Infection Triage.
  - **Water & Food (6):** Water Purification & Chlorination, Water Sourcing & Catchment, Pressure Canning & Drying, Root Cellars & Zero-Power Cold Storage, Salting & Curing Meats, Hydroponics (Kratky) & Aquaponics.
  - **Bushcraft & Hunting (4):** Essential Field Knots & Lashings, Small Game Traps/Snares & Fishing, Field Shelters, Hunting & Field Dressing Game.
  - **Energy Generation (4):** Off-Grid Solar PV & Battery Setup, DIY Wind Turbines, Micro-Hydroelectric Systems, Generator Safety & Emergency Radio.
  - **Field Engineering (5):** Pulley Systems & Rigging (2:1, 3:1 Z-Drag, 4:1, Spanish Windlass), Permanent Earthbag/Timber & Fallout Shelters, Small Engine & Diesel Troubleshooting, Field Welding & Blacksmithing, Passive Earth-Tube Cooling & Wood-Gas Heating.
- **Natural Offline Voice Guide:** Powered locally by Kokoro-82M neural voices (defaulting to *Claire — Warm Young Nurse*) with automatic Piper CPU and OS speech fallback.
- **Snap-a-Photo Field Triage & Case Log:** Capture or upload photos offline, save notes, and edit or delete triage cases locally with built-in life-safety and foraging guardrails.
- **Permanent Safety Opt-Out:** Acknowledge the safety notice once and permanently hide startup popups and chat disclaimers (persisted locally on the AEGIS drive via `/api/prefs` and toggleable anytime in Settings).

## Repository Layout

- `docs/` — Public launch website, live UI screenshots, and 1080p Claire-narrated walkthrough video (hosted via GitHub Pages at `https://gmascagni.github.io/NGOGS/`).
- `app/` — AEGIS air-gapped offline web portal, Python server (`aegis_server.py`), Kokoro-82M/Piper offline voice integration, 23 playbooks, field triage tools, scripts, and 17 automated security/safety smoke tests.
