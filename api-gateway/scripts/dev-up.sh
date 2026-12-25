#!/usr/bin/env bash
# Starts everything on one machine and prints the links to open.
#   ./scripts/dev-up.sh                 fake payment server, nothing is kept after it stops
#   PAYMENT=real ./scripts/dev-up.sh    real payment service with PostgreSQL and a fake bank
#   PRINT=fake ./scripts/dev-up.sh      also the print service with PostgreSQL and a fake printer
#   MEDIA=fake ./scripts/dev-up.sh      also the photo uploader with PostgreSQL and a fake cloud
set -euo pipefail

PAYMENT="${PAYMENT:-fake}"
if [[ "$PAYMENT" != fake && "$PAYMENT" != real ]]; then
  echo "PAYMENT must be fake or real" >&2
  exit 2
fi

PRINT="${PRINT:-off}"
if [[ "$PRINT" != off && "$PRINT" != fake ]]; then
  echo "PRINT must be off or fake" >&2
  exit 2
fi

MEDIA="${MEDIA:-off}"
if [[ "$MEDIA" != off && "$MEDIA" != fake ]]; then
  echo "MEDIA must be off or fake" >&2
  exit 2
fi

AG="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$AG/dist"
GW="$DIST/cumulus-gateway"
FP="$DIST/fake-payment"
FB="$DIST/fake-booth"
CFG="$DIST/dev-config.json"
PAY="$(cd "$AG/../services/core-services/payment" && pwd)"
PW="$(cd "$AG/../services/core-services/print-worker" && pwd)"
UP="$(cd "$AG/../services/media-offload-services/cloud-uploader" && pwd)"

if [[ "$PAYMENT" == real || "$MEDIA" == fake ]]; then
  if ! node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 18) ? 0 : 1)'; then
    echo "The payment service and the uploader need Node 22.18 or newer, this is $(node --version)" >&2
    exit 1
  fi
fi
if [[ "$PAYMENT" == real && ! -d "$PAY/node_modules" ]]; then (cd "$PAY" && npm ci); fi
if [[ "$MEDIA" == fake && ! -d "$UP/node_modules" ]]; then (cd "$UP" && npm ci); fi
if [[ ("$PAYMENT" == real || "$PRINT" == fake || "$MEDIA" == fake) && -z "${DATABASE_URL:-}" ]]; then
  docker compose -f "$PAY/compose.yaml" up -d --wait
  DATABASE_URL="postgres://postgres:cumulus-dev@127.0.0.1:5433/cumulus"
fi

"$AG/scripts/build-dist.sh"
if [[ "$PRINT" == fake ]]; then
  (cd "$PW" && go build -o "$DIST/" ./cmd/print-worker ./cmd/fake-printer)
fi

cd "$DIST"

cleanup() {
  local pid
  for pid in "${FPID:-}" "${GWID:-}" "${PWID:-}" "${PRID:-}" "${UPID:-}" "${CLID:-}"; do
    if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi
  done
}
trap cleanup EXIT INT TERM

echo '{"devices":[]}' >"$DIST/devices.json"

parse_add() {
  local kind=$1 name=$2
  local out id key link
  out=$("$GW" keys add --config "$CFG" --kind "$kind" --name "$name")
  id=$(printf '%s\n' "$out" | sed -n '1s/^device \([^ ]*\) created.*$/\1/p')
  key=$(printf '%s\n' "$out" | sed -n 's/^key (shown once): //p')
  link=$(printf '%s\n' "$out" | sed -n 's/^link: //p')
  echo "$id|$key|$link"
}

IFS='|' read -r POS_ID POS_KEY POS_LINK < <(parse_add pos-ipad "iPad door 1")
IFS='|' read -r STAFF_ID STAFF_KEY STAFF_LINK < <(parse_add staff-pc "Staff counter")
IFS='|' read -r BOOTH_ID BOOTH_KEY BOOTH_LINK < <(parse_add booth "Booth 1")

SETTINGS="$DIST/payment-settings.json"
if [[ "$PAYMENT" == real ]]; then
  # A part that is not started here is "not connected" on the checklists instead of broken.
  PRINT_URL=null
  MEDIA_URL=null
  if [[ "$PRINT" == fake ]]; then PRINT_URL='"http://127.0.0.1:7004"'; fi
  if [[ "$MEDIA" == fake ]]; then MEDIA_URL='"http://127.0.0.1:7003"'; fi
  cat >"$SETTINGS" <<EOF
{
  "boothDevices": { "$BOOTH_ID": 1 },
  "deviceNames": { "$POS_ID": "iPad cửa 1" },
  "services": { "print": $PRINT_URL, "media": $MEDIA_URL }
}
EOF
  export FAKE_BANK_SECRET="${FAKE_BANK_SECRET:-dev-only}"
  (cd "$PAY" && DATABASE_URL="$DATABASE_URL" PAYMENT_SETTINGS="$SETTINGS" exec node src/main.ts) &
  FPID=$!
else
  cat >"$SETTINGS" <<EOF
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
  "$FP" -listen 127.0.0.1:7001 -settings "$SETTINGS" &
  FPID=$!
fi

wait_for() {
  local name=$1 url=$2 pid=$3
  for _ in $(seq 50); do
    if curl -fs -o /dev/null "$url"; then return; fi
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "The $name stopped, see the message above" >&2
      exit 1
    fi
    sleep 0.2
  done
}
wait_for "payment server" http://127.0.0.1:7001/healthz "$FPID"

if [[ "$PRINT" == fake ]]; then
  "$DIST/fake-printer" -sample "$DIST/sample.png"
  "$DIST/fake-printer" -listen 127.0.0.1:6310 -dir "$DIST/printed" -paper 20 -seconds 12 &
  PRID=$!
  cat >"$DIST/print-settings.json" <<EOF
{
  "listen": "127.0.0.1:7004",
  "boothDevices": { "$BOOTH_ID": 1 },
  "pictureDir": "pictures",
  "printers": [
    { "id": "fake-1", "name": "Máy in giả", "address": "ipp://127.0.0.1:6310/ipp/print", "trayCapacity": 20, "paperLowAt": 2 }
  ]
}
EOF
  DATABASE_URL="$DATABASE_URL" "$DIST/print-worker" -settings "$DIST/print-settings.json" &
  PWID=$!
  wait_for "print service" http://127.0.0.1:7004/healthz "$PWID"
fi

if [[ "$MEDIA" == fake ]]; then
  node "$UP/test/fake-cloud.ts" 24090 >"$DIST/fake-cloud.log" &
  CLID=$!
  for _ in $(seq 50); do
    if grep -q "shop key" "$DIST/fake-cloud.log"; then break; fi
    sleep 0.2
  done
  echo "{ \"boothDevices\": { \"$BOOTH_ID\": 1 } }" >"$DIST/media-settings.json"
  (cd "$UP" && DATABASE_URL="$DATABASE_URL" MEDIA_DIR="$DIST/photos" MEDIA_SETTINGS="$DIST/media-settings.json" \
    CLOUD_URL="http://127.0.0.1:24090" CLOUD_SHOP_KEY="$(sed 's/.*shop key //' "$DIST/fake-cloud.log")" \
    exec node src/main.ts) &
  UPID=$!
  wait_for "photo uploader" http://127.0.0.1:7003/healthz "$UPID"
fi

"$GW" serve -config "$CFG" &
GWID=$!

sleep 0.5

GATEWAY_URL="http://127.0.0.1:8080"

echo ""
echo "Ticket page:  $POS_LINK"
echo "Staff board:  $STAFF_LINK"
echo ""
BOOTH="CUMULUS_GATEWAY_URL=$GATEWAY_URL CUMULUS_BOOTH_DEVICE_KEY='$BOOTH_KEY' $FB"
echo "Fake booth, one extra print paid in cash:"
echo "  $BOOTH -prints 1 -pay cash"
echo "Fake booth, start a session with a ticket code:"
echo "  $BOOTH -redeem 123456"
echo ""
if [[ "$PAYMENT" == real ]]; then
  echo "Fake bank, a customer pays 39.000đ (use the transfer note from the ticket page):"
  echo "  (cd '$PAY' && FAKE_BANK_SECRET='$FAKE_BANK_SECRET' npm run fake-bank -- --amount 39000 --note 'DL1-001 Cumulus')"
  echo ""
fi
if [[ "$PRINT" == fake ]]; then
  echo "Print a sample picture, the sheet appears in $DIST/printed after 12 seconds:"
  echo "  curl -X PUT -H 'Authorization: Device $BOOTH_KEY' -H 'Content-Type: image/png' --data-binary '@$DIST/sample.png' \"$GATEWAY_URL/api/print/booth/jobs/\$(uuidgen)?copies=1&kind=package\""
  echo "Jam the fake printer (also: cover ink paused offline slow), and an empty fault to fix it:"
  echo "  curl -X POST 'http://127.0.0.1:6310/fake?fault=jam'"
  echo "What staff see:"
  echo "  curl -H 'Authorization: Device $STAFF_KEY' $GATEWAY_URL/api/print/staff/printers"
  echo ""
  echo "Print service PID $PWID, fake printer PID $PRID"
fi
if [[ "$MEDIA" == fake ]]; then
  echo "Photos from the booth go to $DIST/photos and on to the fake cloud"
  echo "Photo uploader PID $UPID, fake cloud PID $CLID"
fi
echo "Payment ($PAYMENT) PID $FPID, gateway PID $GWID (Ctrl+C stops everything)"

wait
