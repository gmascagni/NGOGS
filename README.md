# Noob's Guide to Off-Grid Survival

**Offline Field Intelligence, Photo Diagnostics, Voice Procedures & 17,000+ Indexed Manual Pages.**

Live Site: https://gmascagni.github.io/NGOGS/

## Overview

When power and cellular service disappear, *Noob's Guide to Off-Grid Survival* puts an entire emergency handbook, deterministic field calculators, hands-free voice guidance, and on-device visual problem diagnosis directly on your laptop—with zero cloud dependency.

### Highlight Features
- **Snap-a-Photo Field Triage:** Inspect spark plugs, fouled carburetors, solar charge controller faults, or mechanical issues completely offline using local vision AI.
- **Instant Manual Search:** Find exact dosage tables, tourniquet instructions, and solar sizing formulas across more than 17,000 pages of verified manuals in milliseconds.
- **Hands-Free Voice Guide:** Natural step-by-step spoken procedures keep your eyes on the casualty, engine, or filter instead of a screen.
- **Life-Safety Guardrails:** Built-in warnings prevent dangerous advice—such as never relying on photo/AI identification for wild foraging mushrooms or plants, and using transfer switches rather than outlet back-feeding.

## Repository Layout

- `docs/` — Public launch website & 1080p walkthrough video (hosted via GitHub Pages at `https://gmascagni.github.io/NGOGS/`).
- `app/` — AEGIS air-gapped offline web portal, Python server (`aegis_server.py`), Kokoro-82M/Piper offline voice integration, field triage tools, scripts, and smoke tests (see [app/README.md](app/README.md) for hardware setup and offline archive download scripts).
