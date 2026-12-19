#!/usr/bin/env bash
set -euo pipefail

AG="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$AG/dist"
GW="$DIST/cumulus-gateway"
FP="$DIST/fake-payment"
CFG="$DIST/dev-config.json"

"$AG/scripts/build-dist.sh"

cd "$DIST"

cleanup() {
  if [[ -n "${FPID:-}" ]]; then kill "$FPID" 2>/dev/null || true; fi
  if [[ -n "${GWID:-}" ]]; then kill "$GWID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

"$FP" -listen 127.0.0.1:7001 &
FPID=$!

"$GW" serve -config "$CFG" &
GWID=$!

sleep 0.5

echo '{"devices":[]}' >"$DIST/devices.json"

parse_add() {
  local kind=$1 name=$2
  local out id key link
  out=$("$GW" keys add --config "$CFG" --kind "$kind" --name "$name")
  id=$(printf '%s\n' "$out" | sed -n '1s/^device \(.*\) created$/\1/p')
  key=$(printf '%s\n' "$out" | sed -n 's/^key (shown once): //p')
  link=$(printf '%s\n' "$out" | sed -n 's/^link: //p')
  echo "$id|$key|$link"
}

IFS='|' read -r POS_ID POS_KEY POS_LINK < <(parse_add pos-ipad "iPad door 1")
IFS='|' read -r STAFF_ID STAFF_KEY STAFF_LINK < <(parse_add staff-pc "Staff counter")

echo ""
echo "Ticket page:  $POS_LINK"
echo "Staff board:  $STAFF_LINK"
echo ""
echo "Fake payment PID $FPID, gateway PID $GWID (Ctrl+C stops both)"

wait