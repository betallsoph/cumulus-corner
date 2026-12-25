#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
AG="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$AG/dist"
PATH="${HOME}/sdk/go1.27.5/bin:${PATH}"

export PATH

mkdir -p "$DIST/pos" "$DIST/staff"

echo "Building ticket page..."
(
  cd "$ROOT/web/customer-portal/pos"
  VITE_POS_API=/api/payment/pos npm run build
  rm -rf "$DIST/pos"/*
  cp -R build/. "$DIST/pos/"
)

echo "Building staff board..."
(
  cd "$ROOT/web/staff-portal"
  VITE_STAFF_API=/api/payment/staff VITE_PRINT_API=/api/print/staff npm run build
  rm -rf "$DIST/staff"/*
  cp -R build/. "$DIST/staff/"
)

echo "Building Go binaries..."
(
  cd "$AG"
  go build -ldflags "-X main.version=${VERSION:-dev}" -o "$DIST/cumulus-gateway" ./cmd/cumulus-gateway
  go build -o "$DIST/fake-payment" ./cmd/fake-payment
  go build -o "$DIST/fake-booth" ./cmd/fake-booth
)

cat >"$DIST/dev-config.json" <<'EOF'
{
  "listen": "127.0.0.1:8080",
  "shopId": "DL01",
  "deviceFile": "devices.json",
  "deviceReloadIntervalSec": 2,
  "services": {
    "payment": "http://127.0.0.1:7001",
    "print": "http://127.0.0.1:7004",
    "media": "http://127.0.0.1:7003"
  },
  "routes": [
    {
      "prefix": "/api/payment/",
      "upstream": "payment",
      "stripPrefix": true
    },
    {
      "prefix": "/api/print/",
      "upstream": "print",
      "stripPrefix": true,
      "maxBodyBytes": 20971520
    },
    {
      "prefix": "/api/media/",
      "upstream": "media",
      "stripPrefix": true,
      "maxBodyBytes": 209715200,
      "responseSec": 120
    }
  ],
  "deviceKinds": {
    "pos-ipad": {
      "allowedPrefixes": ["/api/payment/pos/"]
    },
    "staff-pc": {
      "allowedPrefixes": ["/api/payment/staff/", "/api/print/staff/"]
    },
    "booth": {
      "allowedPrefixes": ["/api/payment/booth/", "/api/print/booth/", "/api/media/booth/"]
    }
  },
  "static": {
    "posDir": "pos",
    "staffDir": "staff"
  },
  "limits": {
    "perDevicePerSec": 20,
    "perDeviceBurst": 100,
    "perIPPerSec": 5,
    "perIPBurst": 10,
    "revealPinPerMin": 10,
    "maxBodyBytes": 1048576,
    "idleLimiterDropMin": 10
  },
  "timeouts": {
    "connectSec": 2,
    "responseSec": 10,
    "healthCheckSec": 1
  },
  "corsAllowedOrigins": []
}
EOF

echo '{"devices":[]}' >"$DIST/devices.json"
echo "Dist ready under $DIST"