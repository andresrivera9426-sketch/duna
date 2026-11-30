#!/usr/bin/env bash
# Compila la APK firmada (release). El código web incluido en la APK es el de docs/ en este momento
# (sin docs/ota: los zips de actualización no van dentro de la APK).
# Uso: bash tools/android.sh   → android/app/build/outputs/apk/release/app-release.apk
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f /workspace/tools/env.sh ] && source /workspace/tools/env.sh
node tools/build.mjs
tmp=$(mktemp -d); mv docs/ota "$tmp/ota"; trap 'mv "$tmp/ota" docs/ota' EXIT
npx cap sync android
(cd android && ./gradlew assembleRelease -q)
ls -l android/app/build/outputs/apk/release/app-release.apk
