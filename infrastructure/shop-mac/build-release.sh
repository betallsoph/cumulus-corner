#!/bin/bash
# Makes one file with everything the shop's Mac runs, on the Mac where the code is.
#   ./build-release.sh [folder]              for the shop; signs the booth app with the team in TEAM
#   ./build-release.sh --without-app [folder]  the services only
# Needs Go 1.27, Node 22.18 or newer, and Xcode for the booth app.
set -euo pipefail

app=yes
if [ "${1:-}" = --without-app ]; then app=no; shift; fi
out="$(mkdir -p "${1:-$HOME/Desktop}" && cd "${1:-$HOME/Desktop}" && pwd)"

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
if [ -z "${VERSION:-}" ]; then
  VERSION="$(date +%Y%m%d-%H%M)-$(git -C "$root" rev-parse --short HEAD)"
  # What is not in git cannot be found again when something goes wrong.
  if [ -n "$(git -C "$root" status --porcelain)" ]; then VERSION="$VERSION-dirty"; fi
fi
export VERSION
name="cumulus-shop-$VERSION"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
release="$work/$name"
mkdir -p "$release/bin" "$release/pages" "$release/services"

for page in web/customer-portal/pos web/staff-portal; do
  (cd "$root/$page" && npm ci --no-audit --no-fund)
done
# The same build as for trying it out; the fake payment server and the fake booth stay behind.
"$root/api-gateway/scripts/build-dist.sh"
cp "$root/api-gateway/dist/cumulus-gateway" "$release/bin/"
cp -R "$root/api-gateway/dist/pos" "$root/api-gateway/dist/staff" "$release/pages/"
cp "$root/api-gateway/config.example.json" "$release/gateway.example.json"
cp -R "$root/shared-contracts/data" "$release/contracts-data"

(cd "$root/services/core-services/print-worker" && go build -trimpath -o "$release/bin/print-worker" ./cmd/print-worker)
# -trimpath: the same code gives the same file on every Mac, see main.go.
(cd "$here/backup-runner" && go build -trimpath -buildvcs=false -o "$release/bin/cumulus-backup" .)

for service in core-services/payment media-offload-services/cloud-uploader; do
  from="$root/services/$service"
  to="$release/services/$(basename "$service")"
  mkdir -p "$to"
  for part in src migrations assets package.json package-lock.json; do
    if [ -e "$from/$part" ]; then cp -R "$from/$part" "$to/"; fi
  done
  (cd "$to" && npm ci --omit=dev --no-audit --no-fund)
done
rm -rf "$release/services/payment/src/cli"

mkdir "$release/shop-mac"
for part in shop run.sh shop.example.json package.json launchd src; do cp -R "$here/$part" "$release/shop-mac/"; done
ln -s shop-mac/shop "$release/shop"

if [ "$app" = yes ]; then
  if [ -n "${TEAM:-}" ]; then
    sign=(CODE_SIGN_STYLE=Automatic "DEVELOPMENT_TEAM=$TEAM")
  else
    echo "TEAM is not set, so the app gets no lasting signature: macOS will ask for the camera again after every update." >&2
    sign=(CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM=)
  fi
  xcodebuild build -quiet -project "$root/cumulus-corner-app/CumulusCorner/CumulusCorner.xcodeproj" -scheme CumulusCorner \
    -configuration Release -destination 'platform=macOS,arch=arm64' -derivedDataPath "$work/xcode" "${sign[@]}"
  ditto "$work/xcode/Build/Products/Release/CumulusCorner.app" "$release/CumulusCorner.app"
fi

printf '{ "version": "%s" }\n' "$VERSION" >"$release/version.json"
tar -czf "$out/$name.tar.gz" -C "$work" "$name"
echo "$out/$name.tar.gz"
