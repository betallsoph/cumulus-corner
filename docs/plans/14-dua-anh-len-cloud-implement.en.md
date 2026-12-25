# Steps: Sending the photos to the cloud

This file records the steps for the way of the digital files from the booth to the customer's phone. Claude wrote the code on 25/12, so the boxes below are ticked; they stay here so whoever continues knows what was done, in which order, and how it is checked.

- Plan (what and why): [`14-dua-anh-len-cloud.en.md`](14-dua-anh-len-cloud.en.md). If the two files disagree, follow the plan.
- Vietnamese version: [`14-dua-anh-len-cloud-implement.md`](14-dua-anh-len-cloud-implement.md) and [`14-dua-anh-len-cloud.md`](14-dua-anh-len-cloud.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- How to run it, settings, where the code is: `services/media-offload-services/cloud-uploader/README.en.md` and `infrastructure/cloudflare/download-api/README.en.md`.

---

## Rules for an agent who continues

1. Everything that touches the photo storage goes through `src/storage.ts` of the Worker. Nothing there may need a feature that only R2 has.
2. While a visit is locked, no answer may lead to an original, a small picture without watermark, or the archive. The test for it stays.
3. Never write a whole visit code, a key or a signed link to a log, a file name or an error message.
4. No call to the outside while a database write is open.
5. A migration that has run is never edited; add a new file. A new table in the schema `media` needs row level security and only the rights the Worker uses.
6. Tests never call a real Cloudflare or Supabase account.
7. A change in what the two sides say to each other starts in the contract, in both languages, the OpenAPI file and the schema. Then the Worker and the fake cloud change together.

## Stage 1. Contracts

- [x] `shared-contracts/api/media.en.md`: details the first version left open (list in the commit), and `media.openapi.yaml`, `schemas/media.schema.json`.
- [x] `download.en.md` and its OpenAPI file: 503 `not_available` while buying is not open, what a locked file looks like.

## Stage 2. The cloud side

- [x] `migrations/0001_init.sql`: the schema `media`, row level security, the role `media_api`. `scripts/migrate.ts`, `scripts/shop-key.ts`.
- [x] `src/storage.ts`: list, upload link, download link, delete.
- [x] `src/ingest.ts`: what the shop calls. `src/page.ts`: what the page calls.
- [x] `src/app.ts`: routes, limits, CORS. `src/index.ts`: settings and the daily job.
- [x] `test/fake-s3.ts`: a small storage that checks signatures by itself, because the local R2 of `wrangler` has no signed links.

## Stage 3. The shop side

- [x] `migrations/0001_init.sql`, `src/disk.ts`, `src/visits.ts`, `src/http/`: take files from the booths.
- [x] `src/pictures.ts`, `src/zip.ts`: small pictures, watermark, archive.
- [x] `src/cloud.ts`, `src/upload.ts`, `src/quiet.ts`, `src/loop.ts`: the way up. `src/clean.ts`: room on the disk.
- [x] `test/fake-cloud.ts`: a cloud that breaks on demand.

## Stage 4. The page

- [x] Says that buying is not open and sends the customer to the counter. A locked video is shown as a picture.
- [x] A locked page asks again when the customer comes back to it, so it opens by itself after buying at the counter.
- [x] `static/_headers`, and `infrastructure/cloudflare/download-page` to serve the page.

## Stage 5. The whole way

- [x] `services/media-offload-services/cloud-uploader/e2e`: the tests in section 12 of the plan.
- [x] The job `photos-to-cloud` in `.github/workflows/checks.yml`.

## Checks

```bash
export TEST_DATABASE_URL=postgres://...
cd services/media-offload-services/cloud-uploader && npm run check
cd infrastructure/cloudflare/download-api && npm run check
cd services/media-offload-services/cloud-uploader/e2e && npm run e2e
```

## Left before customers use it

- [ ] The PO answers the questions in section 14 of the plan, first of all the domain.
- [ ] The PO opens the accounts; then the steps in `infrastructure/cloudflare/download-api/README.en.md`.
- [x] The booth app sends its files as in section 2 of `media.en.md`, and prints the QR code with the page's address (plan 08).
- [ ] The device ids of the booths go into the settings of `cloud-uploader` (the gateway already sends `/api/media/` to port 7003).
- [ ] Go through the list in section 13 of the plan with a real visit, on an iPhone and an Android phone, on the shop's Wi-Fi and on 4G.
- [ ] Somebody has to notice when uploads stop. Until there is a warning on the staff board, `/healthz` and the log are the only signs.
