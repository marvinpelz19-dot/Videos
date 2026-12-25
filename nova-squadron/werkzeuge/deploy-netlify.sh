#!/usr/bin/env bash
# Lädt dist/web als neue Fassung auf die Netlify-Seite trade-force-essen hoch.
# Vorher: node build.mjs && node build-standalone.mjs && node build-web.mjs
# Das Zugriffstoken steht NIE in dieser Datei, sondern in der Umgebungsvariable NETLIFY_TOKEN
# (Netlify: Profilbild → User settings → Applications → Personal access tokens → New access token).
set -euo pipefail
: "${NETLIFY_TOKEN:?Bitte erst: export NETLIFY_TOKEN=...}"
SITE=1e7d9fe3-5a4d-45da-89c1-7b3999b6adcf
cd "$(dirname "$0")/../dist/web"
ZIP=$(mktemp -d)/web.zip; zip -q -r "$ZIP" .   # eigener Name, damit Live und Vorschau gleichzeitig laufen können
ART=""; [ "${VORSCHAU:-}" = 1 ] && ART="?draft=true&branch=vorschau"   # Vorschau: eigene Adresse, Live-Seite bleibt
ID=$(curl -sS -X POST "https://api.netlify.com/api/v1/sites/$SITE/deploys$ART" -H "Authorization: Bearer $NETLIFY_TOKEN" -H "Content-Type: application/zip" --data-binary @"$ZIP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id') or d)")
echo "Deploy $ID"
for i in $(seq 1 40); do sleep 8
  R=$(curl -sS "https://api.netlify.com/api/v1/deploys/$ID" -H "Authorization: Bearer $NETLIFY_TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('state'), d.get('error_message') or '')")
  echo "$R"; case "$R" in ready*|error*) break;; esac
done
