# Photo download page

Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

The customer opens the link printed on their photo (or the QR on the print) to preview and download booth session files. The page is hosted in the cloud, so it works on the shop Wi-Fi or on 4G.

Share links look like `https://<domain>/s/<code>`. `<code>` is a random hard-to-guess string (at least 22 characters, base64url).

## Try it

Requires Node 22.17 or newer.

```bash
npm install
npm run dev          # open http://localhost:4322/s/ready
npm run build        # export the static shell to dist/
npm run preview      # serve dist/ at http://127.0.0.1:4322
npm run check        # type check, unit tests, build, gzipped JS size budget
npm run e2e          # Playwright (build + scripts/serve-dist.mjs; mock data then faked API)
```

Dev and preview use port **4322** (see `vite.config.ts`).

If you do not set `PUBLIC_DOWNLOAD_API` at `npm run build` time, the page uses **in-browser mock data**. Change `<code>` in the path `/s/<code>` to try each state:

| Code | Situation |
|---|---|
| `ready` | Session is ready with files and a “Download all” archive |
| `processing` | Still processing; after about **8 seconds** it becomes `ready` |
| `locked` | Watermarked previews; unlock payment applies. About **5 seconds** after the payment sheet opens, status moves to paid. For tests, call `window.__downloadMock.pay()` |
| `expired` | Link or session has expired |
| `toomany` | API returns **429** (too many tries) |
| (anything else) | Treated as unknown session — **404** |

With a real backend, set `PUBLIC_DOWNLOAD_API` at build time (e.g. `https://api.example.com/download`). The value is baked into the bundle; rebuild to change API target.

## Build output

`npm run build` writes **`dist/`**: shell HTML, client JS/CSS, and `robots.txt`. SvelteKit `adapter-static` uses `index.html` as the fallback for paths that are not literal files (e.g. `/s/<code>`), matching `scripts/serve-dist.mjs` in e2e. `npm run preview` and production hosting must serve the **same shell** for `/` and `/s/*`, not only per-path static files.

## Hosting

- **Shell for `/s/<code>`:** CDN or static host must return `index.html` (or equivalent) for requests under `/s/` so the client reads the code from `location.pathname` (see `#lib/download-session-code`).
- **No indexing:** Send **`X-Robots-Tag: noindex`** (the page also has `<meta name="robots" content="noindex, nofollow">` in `src/app.html`). `static/robots.txt` disallows all crawlers.
- **Storage CORS:** The object storage bucket that serves `url`, `thumbUrl`, and `zip.url` from the API must allow **CORS `GET`** from the download page origin so browsers can load previews and downloads.

## Checks (`npm run check` and `npm run e2e`)

`npm run check` runs `svelte-check`, Vitest (`tests/`), `vite build`, and `npm run size`. The `size` script totals gzipped bytes of JS files referenced from the shell HTML; the build fails above 35 KB.

`npm run e2e` runs `playwright test` then `playwright test -c playwright.fake.config.ts` on WebKit (iPhone 15) and Chromium (Pixel 7). Both use `npm run build` and `node scripts/serve-dist.mjs` to serve `dist/` (foreground process). The first pass leaves `PUBLIC_DOWNLOAD_API` unset, so the page uses in-browser mock data with the `/s/<code>` values in the table above. The second pass sets **`PUBLIC_DOWNLOAD_API`** (see **`playwright.fake.config.ts`**) to the contract fake server `scripts/fake-download-api.mjs`, without in-browser mock data. Today both passes only check the shell at `/s/<code>`.

## API contract

Written in [`shared-contracts/api/download.md`](../../shared-contracts/api/download.md) (English version [`download.en.md`](../../shared-contracts/api/download.en.md), OpenAPI [`download.openapi.yaml`](../../shared-contracts/api/download.openapi.yaml), data types in [`shared-contracts/schemas/download.schema.json`](../../shared-contracts/schemas/download.schema.json)). The cloud backend (not built yet) must answer exactly like that.