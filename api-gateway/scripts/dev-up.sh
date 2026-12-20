#!/usr/bin/env bash
set -euo pipefail

AG="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$AG/dist"
GW="$DIST/cumulus-gateway"
FP="$DIST/fake-payment"
FB="$DIST/fake-booth"
CFG="$DIST/dev-config.json"

"$AG/scripts/build-dist.sh"

cd "$DIST"

cleanup() {
  if [[ -n "${FPID:-}" ]]; then kill "$FPID" 2>/dev/null || true; fi
  if [[ -n "${GWID:-}" ]]; then kill "$GWID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

echo '{"devices":[]}' >"$DIST/devices.json"

parse_add() {
  local kind=$1 name=$2
  local out id key link
  out=$("$GW" keys add --config "$CFG" --kind "$kind" --name "$name")
  id=$(printf '%s\n' "$out" | sed -n '1s/^device \([^ ]*\) created\( (kind [^)]*)\)\?$/\1/p')
  key=$(printf '%s\n' "$out" | sed -n 's/^key (shown once): //p')
  link=$(printf '%s\n' "$out" | sed -n 's/^link: //p')
  echo "$id|$key|$link"
}

IFS='|' read -r POS_ID POS_KEY POS_LINK < <(parse_add pos-ipad "iPad door 1")
IFS='|' read -r STAFF_ID STAFF_KEY STAFF_LINK < <(parse_add staff-pc "Staff counter")
IFS='|' read -r BOOTH_ID BOOTH_KEY BOOTH_LINK < <(parse_add booth "Booth 1")

FP_SETTINGS="$DIST/fakepay-settings.json"
cat >"$FP_SETTINGS" <<EOF
{
  "discrepancyThresholdVnd": 10000,
  "reportRecipients": [
    "Area Manager (sample)",
    "Shop Owner (sample)"
  ],
  "addonAutoPaySeconds": 8,
  "boothDevices": {
    "$BOOTH_ID": 1
  }
}
EOF

"$FP" -listen 127.0.0.1:7001 -settings "$FP_SETTINGS" &
FPID=$!

"$GW" serve -config "$CFG" &
GWID=$!

sleep 0.5

GATEWAY_URL="http://127.0.0.1:8080"

echo ""
echo "Ticket page:  $POS_LINK"
echo "Staff board:  $STAFF_LINK"
echo ""
echo "Fake booth (cash, 1 extra print):"
echo "  CUMULUS_GATEWAY_URL=$GATEWAY_URL CUMULUS_BOOTH_DEVICE_KEY='$BOOTH_KEY' $FB -prints 1 -pay cash"
echo ""
echo "Fake payment PID $FPID, gateway PID $GWID (Ctrl+C stops both)"

wait