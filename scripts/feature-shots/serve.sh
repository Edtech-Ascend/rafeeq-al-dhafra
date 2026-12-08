#!/bin/bash
# Fresh demo DB + standalone server on :3300 with the stub translator.
cd "$(dirname "$0")/../.."
pkill -f "libre.mjs"; fuser -k 3300/tcp 5555/tcp 2>/dev/null; pkill -f next-server; sleep 1
rm -f /tmp/feat.db* /tmp/feat-meta.json
node scripts/feature-shots/libre.mjs > /tmp/libre.log 2>&1 &
cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/
PORT=3300 DB_PATH=/tmp/feat.db SEED=demo SEED_PIN=1234 ADMIN_PHONES=0500000002 POIS_FIXTURE=$PWD/tests/fixtures/overpass-sample.json \
 INSECURE_COOKIES=1 NEXT_TELEMETRY_DISABLED=1 LIBRETRANSLATE_URL=http://localhost:5555 nohup node .next/standalone/server.js > /tmp/server.log 2>&1 &
for i in $(seq 30); do curl -s -o /dev/null http://localhost:3300/language && break; sleep 1; done; echo up
