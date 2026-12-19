# Background upload page

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

The customer scans the QR code on the booth screen, picks up to 3 photos from their phone and sends them to be used as backgrounds for the session. The page is hosted in the cloud, so it works on the shop Wi-Fi or on 4G.

## Try it

Requires Node 22.17 or newer.

```bash
npm install
npm run dev          # open http://localhost:4321/?t=demo
npm run build        # export the static page to dist/
npm run check        # type check (SvelteKit + svelte-check), build, gzip size budget
npm run e2e          # Playwright (build + preview, mock data and faked API)
```

Without `PUBLIC_UPLOAD_API` (see `.env.example`) the page runs on mock data. Change the code after `?t=` to try each state:

| Code | Situation |
|---|---|
| `demo` | Normal, session has 10 minutes left, up to 3 photos |
| `soon` | Session expires in 25 seconds |
| `flaky` | The first upload fails with a network error; the page retries by itself |
| `offline` | Every upload fails; the Retry button shows |
| `expired` | The code has expired |
| `closed` | The photo session has ended |
| `invalid` | The code does not exist |

### Checks (`npm run check` and `npm run e2e`)

`npm run check` runs `svelte-check`, `vite build` (SvelteKit) and `npm run size`. The `size` script measures gzipped HTML and JS (CSS is inlined in the HTML). Compared with the figures in "What the page does" (~3.23 KB HTML, ~5.92 KB JS), the build fails if HTML exceeds 6 KB or JS exceeds 6.21 KB.

`npm run e2e` runs Playwright on WebKit (iPhone 15) and Chromium (Pixel 7): SvelteKit build then the `scripts/serve-dist.mjs` static server serves `dist/` (foreground process). The first build leaves `PUBLIC_UPLOAD_API` unset, so the page runs on mock data with the `?t=` codes in the table above. The second build sets `PUBLIC_UPLOAD_API` and fakes the API according to the contract (404, 410, 413, 429, network errors on PUT). Image fixtures live in `e2e/fixtures/`.

## What the page does

- Photos are rotated upright, scaled down to at most 3840 pixels on the long side and compressed to JPEG on the phone. Re-compressing also drops the location data in the photo.
- Photos go straight to storage through a link issued by the API, not through the server.
- On network errors it retries 3 times; if it still fails, the Retry button shows.
- Vietnamese and English, picked from the phone's language, with a switch button.
- No icons or emoji. Roomio look (black borders, hard shadows) lives in `src/app.css` and `src/styles/roomio-layout-upload.css` (copied from the POS ticket page, no Tailwind). The UI is SvelteKit: `npm run dev` loads upload logic through the Kit client (`onMount` → `#lib/upload`, CSR when `import.meta.env.DEV`). `npm run preview` (after build) serves the prerendered shell with `./upload.js` from `.svelte-kit/output/client/`, same as production `dist/` for gzip and e2e.
- About 3.23KB of HTML and 5.92KB of JS after compression (6 KB HTML cap, 6.21 KB JS cap).

## API contract

Written in [`shared-contracts/api/upload.md`](../../../shared-contracts/api/upload.md) (English version [`upload.en.md`](../../../shared-contracts/api/upload.en.md), OpenAPI [`upload.openapi.yaml`](../../../shared-contracts/api/upload.openapi.yaml), data types in [`shared-contracts/schemas/upload.schema.json`](../../../shared-contracts/schemas/upload.schema.json)). The cloud part (not built yet) must answer exactly like that.

## What the booth app (Swift) must match

- The QR code opens `https://<domain>/?t=<temporary session code>`. The temporary code is issued by the server and expires after 5 to 10 minutes.
- The button on the booth screen is named **“Gửi ảnh nền”** (English: **“Send a background”**), because the page tells customers to press exactly this button when the code expires.
- Photos sent by customers must pass the sensitive-image filter on the booth machine before they show on screen.
