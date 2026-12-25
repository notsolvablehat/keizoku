#!/usr/bin/env bash
# Adds GSAP, the animation library the landing page uses. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
npm install gsap
echo "Done. GSAP is installed."
