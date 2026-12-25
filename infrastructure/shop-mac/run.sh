#!/bin/bash
# launchd starts every service with this: run.sh <service>. It reads the keys, waits for the database and then becomes
# the service, so launchd watches the real program and starts it again when it dies.
set -euo pipefail

service="$1"
shop="${0%/current/*}"
# The real folder, not the link: a service that starts again in the middle of an update stays with its own version.
release="$(cd "$shop/current" && pwd -P)"
config="$release/config"
# shellcheck source=/dev/null
. "$config/tools.env"

# No fake bank in a real shop: with this set the payment service refuses to start when one is turned on.
export NODE_ENV=production

wait_for_database() {
  until "$POSTGRES_BIN/pg_isready" -q -h 127.0.0.1 -p "$POSTGRES_PORT" -U cumulus_app -d cumulus -t 2; do sleep 1; done
  DATABASE_URL="postgres://cumulus_app:$(cat "$shop/secrets/database-password")@127.0.0.1:$POSTGRES_PORT/cumulus"
  export DATABASE_URL
}

postgres() {
  local data="$shop/data/postgres" old
  # After a power cut the number in this file may belong to another program by now, and PostgreSQL would refuse to start.
  # launchd runs this job only once, so a number that is not a PostgreSQL is a leftover.
  if [ -f "$data/postmaster.pid" ]; then
    old="$(head -n 1 "$data/postmaster.pid")"
    case "$(ps -p "$old" -o comm= 2>/dev/null || true)" in
      *postgres*) ;;
      *) rm -f "$data/postmaster.pid" ;;
    esac
  fi
  # Without a language PostgreSQL on macOS refuses to start.
  export LC_ALL=C
  "$POSTGRES_BIN/postgres" -D "$data" -c config_file="$config/postgres.conf" -c hba_file="$config/pg_hba.conf" &
  server=$!
  # launchd stops programs with SIGTERM, and to that PostgreSQL waits until every client has left. SIGINT ends it at once,
  # with everything written.
  trap 'kill -INT "$server" 2>/dev/null || true' TERM INT
  local code=0
  wait "$server" || code=$?
  # A signal ends the first wait early.
  while kill -0 "$server" 2>/dev/null; do
    code=0
    wait "$server" || code=$?
  done
  exit "$code"
}

case "$service" in
  postgres) postgres ;;
  payment)
    wait_for_database
    export PAYMENT_SETTINGS="$config/payment.json" CONTRACTS_DATA_DIR="$release/contracts-data"
    # Reachable from this Mac only. Nothing from the internet comes to 7002 yet, see plan 15.
    export PAYMENT_LISTEN=127.0.0.1:7001 PAYMENT_WEBHOOK_LISTEN=127.0.0.1:7002
    exec "$NODE" --env-file="$config/payment.env" "$release/services/payment/src/main.ts"
    ;;
  media)
    wait_for_database
    export MEDIA_SETTINGS="$config/media.json" MEDIA_DIR="$shop/data/media" MEDIA_LISTEN=127.0.0.1:7003
    exec "$NODE" --env-file="$config/media.env" "$release/services/cloud-uploader/src/main.ts"
    ;;
  print)
    wait_for_database
    exec "$release/bin/print-worker" -settings "$config/print.json"
    ;;
  gateway)
    exec "$release/bin/cumulus-gateway" serve -config "$config/gateway.json"
    ;;
  *)
    echo "run.sh: unknown service $service" >&2
    exit 2
    ;;
esac
