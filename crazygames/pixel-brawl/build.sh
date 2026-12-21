#!/usr/bin/env bash
# Builds crazygames/pixel-brawl/pixel-brawl-crazygames.zip from this repo. Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")/../.."
npm run build:crazygames
python crazygames/shared/pack.py dist-crazygames crazygames/pixel-brawl/pixel-brawl-crazygames.zip crazygames
