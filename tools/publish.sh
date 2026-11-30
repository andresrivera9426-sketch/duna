#!/usr/bin/env bash
# Publica la web de DUNA y la actualización para la APK (GitHub Pages sirve main:/docs).
# Uso: bash tools/publish.sh "mensaje del commit"
#  1) compila docs/ (web + PWA) y genera docs/ota/duna-<versión>.zip + docs/ota/manifest.json (SHA-256)
#  2) commit + push a main → GitHub Pages lo publica en ~1 min
# Las APK 1.0.9+ lo descargan solas al abrir/volver a la app y lo aplican al siguiente arranque o regreso
# (nunca con un chat abierto, una llamada o el reproductor activo).
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/build.mjs
node -e "const m=require('./docs/ota/manifest.json'); if(!/^[a-f0-9]{64}$/.test(m.checksum)) throw new Error('manifiesto inválido'); console.log('manifiesto', m.version, 'minNative', m.minNative)"
git add -A docs tools src web
git commit -qm "${1:-Publicar web $(node -p "require('./docs/ota/manifest.json').version")}" || echo "sin cambios para commit"
git push -q origin HEAD:main
echo "Publicado. Comprueba: https://andresrivera9426-sketch.github.io/duna/ota/manifest.json"
