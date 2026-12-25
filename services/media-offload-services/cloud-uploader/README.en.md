Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Cloud uploader

The service on the shop server that takes the digital files from the booths, keeps them safe, and sends them to the cloud when the booths are quiet. It follows `shared-contracts/api/media.en.md`. The other end is `infrastructure/cloudflare/download-api`.

Node.js 22.18 or newer runs the TypeScript directly, there is no build step. Plan and reasons: `docs/plans/14-dua-anh-len-cloud.en.md`.

## Try it on one machine

Needs PostgreSQL. The one of the payment service will do (`docker compose -f services/core-services/payment/compose.yaml up -d --wait`). In this folder, first a fake cloud, which prints its address and shop key:

```bash
npm ci
node test/fake-cloud.ts 24090
```

Then the service in a second window, with the address and the key from the first:

```bash
echo '{"boothDevices": {"booth-a": 1}}' > /tmp/media-settings.json
DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/cumulus MEDIA_DIR=/tmp/media \
  MEDIA_SETTINGS=/tmp/media-settings.json CLOUD_URL=http://127.0.0.1:24090 CLOUD_SHOP_KEY=ccs_... npm start
```

And a visit with one photo, as the gateway would pass it on:

```bash
code=$(node -p 'require("crypto").randomBytes(16).toString("base64url")')
call() { curl -s -H 'X-Device-Id: booth-a' -H 'X-Device-Kind: booth' -H 'X-Shop-Id: DL01' "$@"; echo; }
visit=http://127.0.0.1:7003/booth/sessions/$code
call -X PUT $visit --json '{"sessionId":null,"packageId":"basic","digitalIncluded":true,"lang":"vi","shotAt":"2026-12-25T10:00:00Z"}'
call -X PUT $visit/files/photo-1.jpg -H 'Content-Type: image/jpeg' --data-binary @photo.jpg
call -X POST $visit/complete --json "{\"files\":[{\"name\":\"photo-1.jpg\",\"bytes\":$(wc -c < photo.jpg)}]}"
call $visit
```

After a few seconds the last call says `uploaded`. The whole way with the real Worker and the page in a browser is the test in `e2e/`, see "Checks".

## Settings

Environment variables are listed in [`.env.example`](.env.example). Shop settings are a JSON file whose path goes in `MEDIA_SETTINGS`; see [`settings.example.json`](settings.example.json). A misspelled key stops the service with an error.

| Key | What it is for |
|---|---|
| `shop.code` | The shop's code, the same as in the gateway |
| `boothDevices` | Which booth number a booth device id is. A booth that is not listed is refused |
| `watermark.text` | The text over the previews of a customer who has not bought the digital copy |
| `upload.quietSeconds`, `upload.maxWaitSeconds` | The next file waits until the booths have been silent for 5 seconds, but never longer than 60 |
| `upload.retryFirstSeconds`, `upload.retryMaxSeconds` | Without internet: the pauses between tries, from 2 to 60 seconds |
| `upload.refusedMinutes` | A visit the cloud refused is tried again after 60 minutes |
| `upload.stallSeconds` | An upload that moves nothing for 30 seconds is given up and started again |
| `keep.localDays` | Days the originals stay on the shop's disk after they reached the cloud: 14 |
| `keep.unfinishedDays` | Days a visit is kept that the booth never finished: 14 |
| `ffmpeg` | The program that takes a still picture out of a video. `null` shows a plain card instead |

With `CLOUD_URL` and `CLOUD_SHOP_KEY` empty the service only saves photos. They wait and go up once both are set.

## On the shop server

1. Install `ffmpeg` (Ubuntu: `sudo apt-get install ffmpeg`, macOS: `brew install ffmpeg`).
2. Make a folder for the photos on a disk with at least 60 GB free per booth, readable only by the user this service runs as, and put it in `MEDIA_DIR`.
3. Use the shop's database for `DATABASE_URL`. This service keeps to its own schema `media` and makes its tables by itself.
4. Put the device ids of the booths into the settings.
5. `CLOUD_URL` and `CLOUD_SHOP_KEY` come from `infrastructure/cloudflare/download-api/README.en.md`.

`MEDIA_LISTEN` (7003) is for the API gateway only. The service trusts the `X-Device-Id`, `X-Device-Kind` and `X-Shop-Id` headers the gateway stamps, so this port must never be reachable from outside. The gateway has to let bodies of 200 MB through and give them time.

`GET /healthz` says `{"ok": true, "waiting": 3}`: three visits are finished but not in the cloud yet. A number that only grows means that uploads have stopped; the log says why.

`GET /shop/outbox` tells the shop's opening and closing checklists more: whether the cloud answers, how many visits are not there yet, and the newest visit each booth has sent completely. See `shared-contracts/api/media.en.md`, section 2.1.

## Where the code is

| File | What it does |
|---|---|
| `src/http/` | Routes and request checks |
| `src/visits.ts` | What a booth may do with a visit, and its state |
| `src/disk.ts`, `src/files.ts` | Writing files safely; which file types there are |
| `src/pictures.ts` | Small pictures, watermark, still pictures out of videos |
| `src/zip.ts` | The archive |
| `src/upload.ts` | The way up: what is told, in which order, what happens after a cut |
| `src/cloud.ts` | The calls to the cloud |
| `src/quiet.ts` | Knows whether a booth is sending right now |
| `src/clean.ts` | Makes room on the disk |
| `migrations/` | Table structure, numbered. Never edit a file that has run, add a new one |

## Checks

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Each test makes its own scratch database and drops it. `ffmpeg` and `unzip` are needed.

The whole way, from a booth's calls to the customer's page in Chromium, needs Node 22.19 or newer:

```bash
(cd ../../../infrastructure/cloudflare/download-api && npm ci)
(cd ../../../web/download-portal && npm ci)
cd e2e && npm ci && npx playwright install chromium
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run e2e
```

Everything runs on this machine, without any account.
