#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
python3 -B "${SCRIPT_DIR}/scripts/update_and_verify.py" --root "${SCRIPT_DIR}" "$@"
