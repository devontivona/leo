#!/usr/bin/env bash
# Render TRMNL screens exactly as the X would show them (1872×1404, 16 grays).
#   scripts/trmnl-preview.sh <out-dir> [scenario ...]
# With no scenarios, renders every made-up day. "live" renders Leo's real day.
set -euo pipefail
cd "$(dirname "$0")/.."
out="$1"; shift
[ $# -gt 0 ] || set -- morning nursing lunch afternoon due overdue napping feed-due dinner evening bedtime asleep busy stale no-plan napping-no-plan empty
token="$(grep '^LEO_DISPLAY_TOKEN=' .env.local | cut -d= -f2-)"
mkdir -p "$out"; failed=0
for s in "$@"; do
  q=""; [ "$s" = live ] || q="?scenario=$s"
  f="$out/$s.png"
  code="$(curl -s -m 60 -o "$f" -w '%{http_code}' -H @- "${LEO_APP_URL:-http://127.0.0.1:3000}/api/trmnl/preview$q" <<<"Authorization: Bearer $token")" || true
  if [ "$code" = 200 ]; then echo "$f ($(stat -c %s "$f") bytes)"; else echo "FAILED $s: HTTP $code $(head -c 400 "$f")" >&2; rm -f "$f"; failed=1; fi
done
exit $failed
