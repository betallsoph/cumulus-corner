# Plan: Digital download page, first version (runs on mock data)

This file is the plan for the digital download page (`web/download-portal/`), first version. The concrete steps for the agent are in the companion file: [`05-trang-tai-anh-so-implement.en.md`](05-trang-tai-anh-so-implement.en.md).

Vietnamese version: [`05-trang-tai-anh-so.md`](05-trang-tai-anh-so.md) and [`05-trang-tai-anh-so-implement.md`](05-trang-tai-anh-so-implement.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source of every decision: `docs/cumulus-plan-context-global.docx`, sections 6.1, 6.2, 6.3, 7.5, 9.3, 13.1, 13.4, 13.6, 13.7; the upload page contract [`shared-contracts/api/upload.en.md`](../../shared-contracts/api/upload.en.md) as the model.
- Status: **proposal**, written by Claude on 19/12. On the afternoon of 19/12 the PO asked for new code work the agent could do with its remaining usage; every remaining part still has open points, and this page has the fewest, so Claude picked it. Docx section 13.4 still says "discuss later": the first version runs on mock data only. On the night of 19/12 the first version (all screens, roomio look) passed its checks and was merged into `main`; not yet tried on a real iPhone. Anything not marked "Decided" is a proposal waiting for the PO.

**How to read this file**

- **Decided**: the PO decided it and it is in the docx. The agent must not change it.
- **Proposal**: Claude suggests it, the PO has not decided. The agent follows the proposal; any number the server can decide (link lifetime, price) comes from the server and is not hard-coded in the page.
- Where this file says nothing, the agent does not invent new features. Write it down as a question in the report.

---

## 1. What the page does

Customers open the page on their phone, from the "Download photos" button in the Zalo message or from the QR code printed on the edge of the photo. The page lets them view and save the photos of their session: original photos, the printed layout, GIF, behind-the-scenes video, with a button to download everything at once. Customers whose package has no digital copy (the Student package) see watermarked previews and buy the digital copy right on the page by VietQR bank transfer.

The first version is only the page and the API contract. The cloud backend is not built yet (docx section 13.6), so the page runs on mock data inside the browser, plus a small fake server used only by tests.

## 2. What is decided (from the docx)

- **Decided** (13.1): the digital download page is a separate page, not part of the customer portal.
- **Decided** (13.1): customer pages are Vietnamese and English only; Korean customers use English. Language follows the device, with a Vietnamese/English toggle, and the choice is remembered for next time.
- **Decided** (13.4, PO agreed): Student package customers can buy the digital copy for 10k right on the page, paying by VietQR on their phone; they can still buy it after they get back to their hotel.
- **Decided** (6.1, 6.2): the Student package has no digital copy; the digital files and video upgrade is 10k.
- **Decided** (9.3): the link uses a random hard-to-guess code, not a sequence number, and expires after about 30 days.
- **Decided** (PO, 19/12): web pages use SvelteKit, built as static pages.
- **Decided** (0.3): no emoji and no icons on the page.
- Ideas listed in 13.4 (raised by the PO, the first version follows them): link form `.../s/<code>`, with protection against code guessing; four states processing, ready, locked, expired; content is original photos, the printed layout, GIF, behind-the-scenes video; a "Download all" button that is a zip made at upload time; saving to the iPhone photo library through the system share button; a clear "Photos kept until dd/mm"; blocked from search engines; every page open asks for fresh download links because storage links live at most 7 days.
- The "which package gets which files" table in 6.3 is still a suggestion, not decided. The page does not depend on it: it shows whatever files the server lists.

## 3. Not in the first version, and why

| Item | Why not yet |
|---|---|
| Cloud backend (download links, guess protection, receiving money) | Section 13.6: the PO wants it step by step, not built yet. The first version fixes the contract first, like the upload page |
| Where the page is hosted in the cloud, domain name | Hosted on Cloudflare (PO, 23/12), no domain name yet. The README only says what the web host must do |
| Real VietQR and payment confirmation | Needs a bank account and a payment gateway (section 8.2), not decided |
| Button that opens the banking app directly | Proposed for later: each bank has its own link style, needs testing on real phones |
| Inviting customers to the app | The PO decided on 25/12: the app is the main place to get photos, and this page stays to invite customers there. Done when the app exists. Proposal: the page still lets customers download what they bought, and adds a preview of the print as a short video with an "Open in the app" button; the QR code stays the same, and phones with the app open the app directly (docx section 14.1) |

## 4. Claude's proposals (waiting for the PO)

- **Proposal**: folder `web/download-portal/`, because the page is not part of the customer portal. Dev port 4322 (the upload page uses 4321).
- **Proposal**: same tools, same versions and same patterns as the upload page (SvelteKit, Svelte 5, TypeScript, vitest, Playwright on iPhone Safari and Android Chrome, a size check). Look: see the Decided line just below.
- **Decided** (PO, 19/12): same look as the ticket page, that is the roomio look copied from the ticket page code; text and button sizes stay phone sized. Plain cards are white as in roomio; background colors belong only to package cards on the ticket page.
- **Proposal**: the link lifetime and the digital copy price come from the server; the page does not hard-code them. Mock data uses 30 days and 10,000 VND.
- **Proposal**: the customer is holding the very phone the page is on, so they cannot scan a QR code shown on its screen. The page shows the QR image with a hint to long-press, save it and open it in the banking app, and shows bank name, account number, account name, amount and transfer note, each with a copy button. The page asks the server every 3 seconds whether the money arrived; when it has, the page unlocks right away.
- **Proposal**: a web page cannot post straight to Instagram or TikTok. The "Save" button opens the phone's share sheet (which has Save to Photos, Instagram, TikTok); phones without a file share sheet get a normal download.
- **Proposal**: block search engines with a `noindex` tag, and do not leak the link (which holds the code) to other sites, using a `referrer` tag. No third-party code, external fonts or analytics.
- **Proposal**: initial JavaScript at most 35 KB gzip; the check fails above it.

## 5. API contract (summary)

The agent writes the full version in `shared-contracts/api/download.md` (Vietnamese), `download.en.md` (English), `download.openapi.yaml`, and the data types in `shared-contracts/schemas/download.schema.json`.

| Call | Returns |
|---|---|
| `GET {API}/download-sessions/{code}` | 200 session info: status, shoot date, expiry date, booth number, language the customer chose when buying the ticket, file list (fresh links on every call), zip, unlock price. 404 unknown code. 429 too many tries |
| `POST {API}/download-sessions/{code}/unlock` | 200 transfer info: payment id, amount, VietQR image, bank details, payment deadline. 409 session is not locked |
| `GET {API}/download-sessions/{code}/unlock/{paymentId}` | 200 pending, paid, or expired |

Storage must let the page fetch files (CORS), because the page fetches files to open the share sheet.

## 6. Screens

| Screen | When | What the customer sees |
|---|---|---|
| Processing | Photos not uploaded yet | "Your photos are being prepared, please wait" and a moving bar; the page asks again every 10 seconds |
| Ready | Photos are there and the customer is entitled | Shoot date, "Photos kept until dd/mm/yyyy" (Vietnam time), thumbnail grid: print first, then photos, GIF, video. Tap to view large, with a Save button; a Download all button |
| Locked | Package has no digital copy | Watermarked previews (the server watermarks), a banner to buy digital files and video for 10,000 VND, a button that opens the transfer sheet. No Save or Download all |
| Expired | Past the keep date | "This link expired on dd/mm/yyyy", no photos |
| Not found | Wrong code (404) | A hint to check the link in the Zalo message or the QR code on the photo |
| Too many tries | Blocked for guessing (429) | A hint to try again in a few minutes |
| Network error | Call failed | A retry button |

## 7. Mock data and fake server

- In the browser (when `PUBLIC_DOWNLOAD_API` is not set): codes `ready`, `processing` (ready after about 8 seconds), `locked` (counts as paid about 5 seconds after the transfer sheet opens), `expired`, `toomany` (429); any other code is 404.
- A fake server for tests, like the upload page's: follows the contract (404, 429, 409, CORS), and the built page calls it.
- Sample images made by a script, small to keep the repo light.

## 8. Tests

- Unit tests: mapping API failures to error kinds, date formatting in Vietnam time, language choice, VND formatting, contract checks (mock data matches the JSON Schema, routes in the contract file match the OpenAPI file).
- Browser tests on iPhone Safari and Android Chrome, against both mock data and the fake server: every screen, the full digital copy purchase, the language toggle remembered after reload, Save falling back to a normal download when the phone has no share sheet, the `noindex` and `referrer` tags, no requests to any host other than the page and the API, text and button sizes.
- Do not skip, retry or loosen a test to make it pass.

## 9. What the PO will see

In `web/download-portal/`, run `npm install` then `npm run dev`, open `http://127.0.0.1:4322/s/ready` on the computer or in the browser's phone mode. Change `ready` to `processing`, `locked`, `expired`, `toomany` or any code to see each screen.

## 10. Questions waiting for the PO

1. Is 30 days right for the link lifetime, or another number?
2. Which package gets which files (the suggested table in 6.3)? The page does not need the answer, but the mock data follows the suggested table.
3. For buying the digital copy: add a button that opens the banking app directly (later, needs testing on real phones)?
4. Where in the cloud is the page hosted, and under which domain (section 10)?
