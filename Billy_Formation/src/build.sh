#!/usr/bin/env bash
# Chaîne complète de génération : illustrations -> diapositives -> liens/animations -> thème.
# Usage : ./build.sh   (depuis le dossier src, après « npm install »)
set -euo pipefail
cd "$(dirname "$0")"
OUT=../output
[ -f ../assets/illustrations/cover_scene.png ] || node illustrations.js
node build.js
python3 postprocess.py "$OUT/_raw.pptx" "$OUT/_anims.json" "$OUT/Billy_Gestion_Financiere_Business.pptx"
node apply_theme.js "$OUT/Billy_Gestion_Financiere_Business.pptx" theme.json
rm -f "$OUT/_raw.pptx" "$OUT/_anims.json"
echo "OK : $OUT/Billy_Gestion_Financiere_Business.pptx"
