Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Download API

A Cloudflare Worker between the shop, the photo storage and the customer's page. The shop asks it for links to upload with (`shared-contracts/api/media.en.md`, section 3), the page asks it for links to show (`shared-contracts/api/download.en.md`). Once a day it deletes what is older than 30 days. The photos themselves never pass through it.

TypeScript, Node.js 22.19 or newer for the tools. Plan, reasons and cost: `docs/plans/14-dua-anh-len-cloud.en.md`. The other end in the shop: `services/media-offload-services/cloud-uploader`. The folder `../download-page` holds the config that serves the page of `web/download-portal`.

**Nothing here has run on a real account yet.** Every step below still has to be done.

## What the owner has to create

| What | Where | Notes |
|---|---|---|
| A domain | any seller, then added to Cloudflare as a site | Two names under it: one for the page, printed on every photo (`photos.example.com`), one for the API (`api.example.com`) |
| Cloudflare account | dash.cloudflare.com | With the Workers Paid plan, 5 USD a month, and R2 switched on. Both need a payment card |
| Photo storage | commands in step 2 | One private bucket |
| Key for the storage | Cloudflare dashboard, R2, API tokens | Right "Object Read & Write", for this one bucket only. Gives an access key id and a secret |
| Supabase project | supabase.com | Region Singapore, Pro plan (25 USD a month) for the daily backups. Plan 12 uses the same project |

Turn on two-step sign-in for both accounts. Whoever has them has every customer's photos.

## Setting it up

The commands run in this folder, on the machine of whoever does the setup. Replace `example.com` and everything in `<...>`.

**1. Sign in.** Opens the browser.

```bash
npm ci
npx wrangler login
```

**2. The storage.** The CORS command lets the page read files from it. The last one is a safety net that deletes files after 60 days, in case the daily job ever stops; it must stay well above `KEEP_DAYS`.

```bash
npx wrangler r2 bucket create cumulus-photos --location apac
echo '{"rules":[{"allowed":{"origins":["https://photos.example.com"],"methods":["GET"]}}]}' > /tmp/r2-cors.json
npx wrangler r2 bucket cors set cumulus-photos --file /tmp/r2-cors.json
npx wrangler r2 bucket lifecycle add cumulus-photos old-visits visits/ --expire-days 60
```

Never switch on public access for this bucket.

**3. The database.** In Supabase, "Connect" shows the address for a direct connection. The first line reads it without showing it or leaving it in the history of the terminal. A network without IPv6 cannot use the direct address; take the one named "Session pooler" for this step only.

```bash
read -rs DATABASE_URL && export DATABASE_URL
npm run migrate
```

**4. A sign-in for the Worker.** It gets a role that can only reach its own tables, with a password that nobody has to see or keep: when it is lost, run this step again with `hyperdrive update <id>` instead of `create`.

```bash
MEDIA_PASSWORD=$(openssl rand -hex 24)
psql "$DATABASE_URL" -c "ALTER ROLE media_api LOGIN PASSWORD '$MEDIA_PASSWORD'"
npx wrangler hyperdrive create cumulus-media --caching-disabled \
  --connection-string="postgres://media_api:$MEDIA_PASSWORD@db.<project>.supabase.co:5432/postgres"
```

**5. The settings.** In `wrangler.jsonc`: the id from step 4 under `hyperdrive`; `PAGE_ORIGIN` is `https://photos.example.com`; `STORAGE_ENDPOINT` is `https://<account id>.r2.cloudflarestorage.com`; `routes` gets `api.example.com`, and `workers_dev` becomes `false`. None of these are secrets, so commit them.

**6. Send it up**, then give it the two halves of the storage key. Each command asks for the value.

```bash
npx wrangler deploy
npx wrangler secret put STORAGE_ACCESS_KEY_ID
npx wrangler secret put STORAGE_SECRET_ACCESS_KEY
```

**7. The page.** Fill in `routes` in `../download-page/wrangler.jsonc` with `photos.example.com` and set `workers_dev` to `false`. The address of the API is built into the page: without it the page shows made-up photos.

```bash
(cd ../../../web/download-portal && npm ci && PUBLIC_DOWNLOAD_API=https://api.example.com/download npm run build)
npx wrangler deploy --config ../download-page/wrangler.jsonc
```

**8. A key for the shop.** Shown once. It goes into `CLOUD_SHOP_KEY` on the shop server, and `CLOUD_URL` is `https://api.example.com`. `DL01` is the shop's code there.

```bash
npm run shop-key -- DL01
```

**9. Look whether it works.** The first call must answer 404 with `visit_not_found`, which means that Worker and database talk to each other. A 500 means that a setting is missing; `npx wrangler tail` shows which. Then send one visit from the shop and go through section 13 of the plan.

```bash
curl -i https://api.example.com/download/download-sessions/AAAAAAAAAAAAAAAAAAAAAA
```

## Later

- **A new version**: `npm run migrate` when there is a new file in `migrations/`, then `npx wrangler deploy`.
- **The shop key leaked or was lost**: `npm run shop-key -- DL01` again. The old key stops at once.
- **The storage key leaked**: make a new one in the dashboard, `secret put` both halves, then delete the old one. Links to photos signed with the old key stop working; the page gets new ones when it is opened again.
- **Another shop**: `npm run shop-key -- DL02`.
- **A customer asks to delete a visit**: not built. By hand, in the SQL editor of Supabase, with the code from the customer's link: `UPDATE media.visits SET expires_at = now() WHERE code_hash = sha256('<code>'::bytea)`. The page says "expired" at once and the next daily run deletes the files. The originals in the shop leave its disk after 14 days.

## Settings

In `wrangler.jsonc`, except for the two secrets.

| Key | For now | What it is for |
|---|---|---|
| `PAGE_ORIGIN` | | The page's address. Browsers may call the API only from there |
| `KEEP_DAYS` | 30 | Days a visit stays open, from the moment the page opens |
| `LINK_HOURS` | 24 | How long a link to a photo works |
| `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET` | R2 | Any S3 compatible storage fits here |
| `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | | Secrets, see step 6 |
| `ratelimits` | 120 | Calls a minute for one internet address. A wrong code counts 20 |
| `triggers` | 20:00 UTC | The daily cleaning, 3 in the morning in Vietnam |

## Where the code is

| File | What it does |
|---|---|
| `src/index.ts` | Start: settings, daily job |
| `src/app.ts` | Routes, limits, CORS, errors |
| `src/ingest.ts` | What the shop calls |
| `src/page.ts` | What the page calls. Which links a locked visit gets is decided here |
| `src/visits.ts` | State of a visit, names of the files in storage, cleaning |
| `src/storage.ts` | The only door to the storage |
| `src/check.ts` | Checks on what the shop sends |
| `src/secrets.ts` | Hashes, comparing keys |
| `migrations/` | Table structure, numbered. Never edit a file that has run, add a new one |

## Checks

```bash
TEST_DATABASE_URL=postgres://postgres:cumulus-dev@127.0.0.1:5433/postgres npm run check
```

Needs PostgreSQL and no account. Each test makes its own scratch database and drops it; the role `media_api` stays behind on that PostgreSQL. The storage is a small fake in `test/fake-s3.ts`. The whole way with the shop side and the page: `services/media-offload-services/cloud-uploader/e2e`.
