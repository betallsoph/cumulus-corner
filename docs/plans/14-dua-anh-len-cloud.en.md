# Plan: Sending the photos to the cloud

This file is the plan for the way of the digital files: from the booth to the server in the shop, on to the cloud, and to the customer's phone. It fills the gap behind the page of plan 05, which until now only ran on fake data. The steps are in [`14-dua-anh-len-cloud-implement.en.md`](14-dua-anh-len-cloud-implement.en.md).

Vietnamese version: [`14-dua-anh-len-cloud.md`](14-dua-anh-len-cloud.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source: `docs/cumulus-plan-context-global.docx`, section 10.2 (cloud), and what the PO said on 25/12.
- Contracts: `shared-contracts/api/media.en.md` (booth, shop, cloud) and `download.en.md` (the customer's page).
- Status: written on 25/12. The whole way passes its tests on one machine, with a fake photo storage. **Nothing has run on a real Cloudflare or Supabase account yet**, because there is none.

**How to read this file**

- **Decided**: the PO decided it. An agent must not change it.
- **Proposed**: Claude suggests it, the PO has not decided. Numbers live in settings so each changes in one place.

---

## 1. What this part does

1. The booth makes a code, tells the shop server at once, and prints the code as a QR code.
2. The booth hands its files to the shop server. From then on they are safe, with or without internet.
3. When the booths are quiet, the shop server sends the files to the cloud, one at a time.
4. The customer scans the code. Until all files are there the page says the photos are being prepared; then it shows them.
5. A customer without a digital copy sees small pictures with the shop's name written over them. When they buy at the counter, the same page opens.
6. After 30 days the files are deleted.

## 2. What is decided

- **Decided** (PO, 23/12): photos in Cloudflare R2, the cloud side on Cloudflare Workers, the database at Supabase.
- **Decided** (PO, 25/12): links open for about 30 days for non-members; one QR code per visit; photos are saved in the shop first and go up when it is quiet; the page stays even when the app becomes the main place to get photos.
- **Decided**: the shop always calls the cloud, never the reverse.
- **Decided**: a second storage in Vietnam comes later. The vendor is not chosen.

## 3. Not in this part, and why

| Not done | Why |
|---|---|
| Running on real accounts | The PO has to open them. The list is in `infrastructure/cloudflare/download-api/README.en.md` |
| Buying on the page | Money belongs to the payment service in the shop, and the cloud cannot call the shop. How a customer pays from home is not decided. The page says that buying is not open and sends the customer to the counter |
| The copy in Vietnam | The vendor is not chosen. The place for it is ready, see section 9 |
| The booth app sending its files | Belongs to the booth app. The contract is ready |
| The gateway route `/api/media/` | Done in the gateway's own part |
| Members | Plan 12 |

## 4. The two programs (proposed details)

| Program | Runs on | Does |
|---|---|---|
| `services/media-offload-services/cloud-uploader` | the server in the shop | takes files from the booths, makes small pictures and the archive, sends everything up |
| `infrastructure/cloudflare/download-api` | Cloudflare Workers | gives the shop links to upload with, gives the page links to show, deletes what is old |

The page itself (`web/download-portal`) is also served by Cloudflare, from the small config in `infrastructure/cloudflare/download-page`.

The files never pass through the Worker. The Worker only signs links, and the shop and the phone talk to the storage directly. That keeps the Worker cheap and lets a 200 MB video through.

## 5. In the shop (proposed details)

- A file is written to disk while it arrives, checked by its size and its first bytes, forced onto the disk, and only then given its real name. A booth that loses its connection leaves nothing half done.
- Small pictures are made only after the booth said it is finished, one after the other on one processor core, so they do not slow down a shoot.
- Small picture for the page: long side 640. Preview with the watermark: long side 1280, the shop's name repeated across the whole picture.
- GIF and video: one still picture stands in for both. A moving preview would need every video to be encoded again on the shop's machine. The still picture out of a video needs the program `ffmpeg`; without it a plain card with the shop's name is shown.
- The archive holds all originals without compression, because photos and videos do not get smaller. It is deleted from the shop's disk after the upload.

## 6. On the way up (proposed details)

- A new visit and a copy that was just bought are told to the cloud at once, also while a large video is on its way.
- Order of the files: small pictures, photos and GIFs, videos, the archive last. One at a time.
- Before each file the uploader waits until no booth has sent anything for 5 seconds, but never longer than 60 seconds.
- Without internet it tries again after 2 seconds, then less and less often, at most 60 seconds apart. A visit whose upload keeps breaking off moves behind the others.
- After a cut or a restart, only what is missing goes up. A file that was cut in the middle starts from its beginning. The largest is usually the archive with 100 to 150 MB, about a minute at 20 Mbit/s, so upload in pieces is not worth its extra code yet.
- When the cloud refuses one visit, or a file is gone from the disk, that visit is put aside for an hour, an error goes to the log, and the others go on.
- The page opens only after the cloud has looked into the storage itself and found every file in the right size.
- The 30 days count from the moment the page opens, not from the shoot, so a shop that was offline does not cost the customer any days.

## 7. What is stored, and who can read it

| Where | What | In plain text? |
|---|---|---|
| Shop server, disk | originals, small pictures | yes, in folders with a random name that has nothing to do with the code |
| Shop server, database | code, booth, package, times, file sizes | yes. The shop needs the code itself to call the cloud with it. Deleted once the link has ended and the files are gone |
| Shop server, environment | the shop key | yes, only there |
| Cloud, database | booth, language, time of the shoot, whether the copy is bought, file names and sizes | yes |
| Cloud, database | the visit code and the shop key | **no, only their SHA-256 hash**. A copy of this database opens no page and lets nobody upload |
| Cloud, storage | originals, small pictures, archive | yes, private. The folder has a random name, so a list of the bucket opens no page either |

- A plain hash without salt is enough here because both secrets are random and long (128 and 256 bits). Guessing them from the hash is not possible, unlike with a password.
- No name, phone number or ticket number goes to the cloud in this part.
- The shop key is compared with every known shop in constant time. The visit code is found by its hash through an index, so the time it takes says nothing about the code.
- All tables are in their own schema `media`, which Supabase does not offer to browsers. Row level security is on for every table, and the roles Supabase gives to browsers have no rights at all. The Worker signs in with a role of its own, `media_api`, that can do nothing outside this schema.
- After the files are deleted, the row of the visit stays without file names, so that an old link says "expired" and not "not found".

## 8. Locked visits, guessing and logs

- While a visit is locked, the answer holds links to the previews with the watermark and nothing else. No link to an original, a small picture without watermark or the archive ever leaves the Worker, and the names of the other files cannot be used without a signature.
- Links end after 24 hours and never later than the visit itself. The page asks for new ones each time it is opened.
- One internet address has 120 calls a minute. A wrong code costs 20 of them, so guessing stops after about 6 tries a minute. With 2 to the power of 128 possible codes guessing would not work anyway; this saves work for the database. All phones on the shop's Wi-Fi share one address: a phone that waits for its photos asks 6 times a minute, so about 20 can wait at once. Raise the number when the shop gets busier than that.
- Browsers may call the API only from the page's own address.
- Logs hold the first 4 characters of a code at most, and never a key or a signed link. Cloudflare's own log line for each request is switched off, because it would hold the whole address and with it the code.

## 9. Room for what comes later

- **Second storage in Vietnam**: everything that touches the storage is in one file, `src/storage.ts`, and uses only the common S3 language, no feature that only R2 has. Another vendor needs another address and other keys.
- **Members (plan 12)**: visits have an `id` of their own that other tables can point to. The daily cleaner touches only the folder `visits/`, so photos that a member keeps go into another folder and are safe. The name `media` for the schema leaves `member` free.
- **More shops**: every visit belongs to a shop, and every shop has its own key. One shop cannot see or change the visits of another.

## 10. What it costs

One booth, 20 visits a day at 100 to 150 MB each, links open for 30 days. Prices read on 25/12/2026.

| Item | Amount per month | Price |
|---|---|---|
| Originals in storage | 600 visits, 60 to 90 GB | |
| The same files again inside the archives | 60 to 90 GB | |
| Small pictures and previews | about 3 GB | |
| **R2 storage together** | 123 to 183 GB, 10 GB free | 0.0185 USD per GB from 01/01/2027: **2.1 to 3.2 USD** |
| R2 calls | under 50,000 writes and some 100,000 reads | free up to 1 million and 10 million |
| Downloads by customers | any amount | free at R2 |
| Cloudflare Workers | far below the 10 million calls included | **5 USD**, one time for all shops |
| Supabase Pro | a few MB of data | **25 USD**, one time for all shops, shared with plan 12 |
| **Together** | | **about 32 to 33 USD** |

- Each further booth adds about 2.3 to 3.4 USD, almost only storage.
- Half of the storage is the archive. Making it while the customer downloads would save about 1 to 1.7 USD a month per booth, for much more code in the Worker. Not worth it now.
- The shop sends 4 to 6 GB up per day. At 20 Mbit/s that is 27 to 40 minutes in total.
- Disk in the shop: 14 days of originals, 28 to 42 GB per booth.
- Supabase has a free plan, but it has no backups and pauses after a week without use.

Price pages: [R2](https://developers.cloudflare.com/r2/pricing/), [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Supabase](https://supabase.com/pricing).

## 11. Temporary numbers

| Where | Key | For now |
|---|---|---|
| Cloud, `wrangler.jsonc` | `KEEP_DAYS` | 30 days |
| | `LINK_HOURS` | 24 hours |
| | `ratelimits` | 120 calls a minute for one internet address |
| | `triggers` | cleaning at 3 in the morning |
| Shop, settings file | `upload.quietSeconds`, `upload.maxWaitSeconds` | 5 and 60 seconds |
| | `keep.localDays`, `keep.unfinishedDays` | 14 days each |
| | `watermark.text` | Cumulus Corner |

The limits for one file (200 MB) and one visit (60 files, 2 GB) are in the contract.

## 12. Tests

- **Shop side**: runs against a fake cloud that can break in every way section 6 names: no internet, a line cut in the middle of a file, a line that goes silent, a lost answer, a refused visit.
- **Cloud side**: the real Worker code against PostgreSQL and a small fake storage that checks every signature by itself. One test runs the Worker in Cloudflare's own runtime on this machine, with the daily job.
- **Contract**: the same test runs against the Worker and against the fake cloud, so the two cannot drift apart.
- **The whole way**: booth calls, the real uploader, the Worker, both databases and the built page in Chromium. A customer who scans early, saves one photo and the archive; a locked visit that is bought; a line cut in the middle of a photo; the power going out during the upload; a link that ended; a code that never was.

## 13. To check again with real accounts

A fake cannot answer these:

1. Whether R2 returns the file name of the archive on phones. It is saved with the file at upload, because Cloudflare's documents do not mention the way that sets it per link.
2. Whether R2 lets the page read the files from its own domain (CORS), on iPhone and Android.
3. How long the first call takes from Vietnam, with the database in Singapore.
4. Whether videos play on the page on a real iPhone.
5. Cloudflare's tool `wrangler` now recommends a newer one called `cf`. Everything here uses `wrangler`; whether to move was not looked into.

## 14. Questions waiting for the PO

1. Which domain? The page and the API each need a name under it, and the page's name is printed on every photo, so it should not change later.
2. When a customer buys the digital copy at the counter after the shoot, who tells the system? Right now it opens when the booth reports the visit again with "bought". A button on the staff board would be more natural and needs a small link from the payment service.
3. Should customers be able to pay on the page from home? If so, that needs a payment provider on the cloud side.
4. The text and the look of the watermark: "Cumulus Corner" in white, across the whole picture. Good like this?
5. Customers' photos will be stored outside Vietnam. Together with docx section 10.2, this is a question for a person who knows the law, before opening.
