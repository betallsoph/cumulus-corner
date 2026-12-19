# Phone pages white

Tested commit: 4ef3266401e6ab2f74d7a5a5622fc8e551e34e46

~~~text
$ node --version
v22.24.0
[exit code 0]

$ cd web/download-portal && npm ci && npm run check

> @cumulus-corner/download-portal@0.1.0 prepare
> svelte-kit sync


added 147 packages, and audited 148 packages in 4s

35 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm notice
npm notice New major version of npm available! 10.9.9 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice

> @cumulus-corner/download-portal@0.1.0 check
> npm run typecheck && npm run test && npm run build && npm run size


> @cumulus-corner/download-portal@0.1.0 typecheck
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/download-portal
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings

> @cumulus-corner/download-portal@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/download-portal


 Test Files  6 passed (6)
      Tests  38 passed (38)
   Start at  15:27:47
   Duration  13.40s (transform 218ms, setup 0ms, import 475ms, tests 13.27s, environment 2ms)


> @cumulus-corner/download-portal@0.1.0 build
> vite build && node scripts/build-download-client.mjs && node scripts/finalize-shell.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 157 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           3.15 kB │ gzip:  0.55 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.DHRK2kp9.css   17.81 kB │ gzip:  4.50 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.13 kB │ gzip:  0.12 kB │ map:   0.32 kB
.svelte-kit/output/server/env.js                                        0.13 kB │ gzip:  0.12 kB
.svelte-kit/output/server/entries/pages/s/_code_/_page.ts.js            0.17 kB │ gzip:  0.15 kB │ map:   0.31 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.25 kB │ gzip:  0.20 kB │ map:   0.32 kB
.svelte-kit/output/server/chunks/config.js                              0.72 kB │ gzip:  0.40 kB │ map:   1.17 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 0.81 kB │ gzip:  0.42 kB │ map:   0.86 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/lang.js                                4.09 kB │ gzip:  1.81 kB │ map:   7.11 kB
.svelte-kit/output/server/entries/pages/s/_code_/_page.svelte.js        6.44 kB │ gzip:  1.55 kB │ map:   8.30 kB
.svelte-kit/output/server/chunks/server.js                             41.25 kB │ gzip: 11.52 kB │ map: 126.88 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.02 kB │ gzip: 32.51 kB │ map: 243.91 kB

✓ built in 285ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 198 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        4.46 kB │ gzip:  0.73 kB
.svelte-kit/output/client/_app/immutable/assets/0.DHRK2kp9.css      17.81 kB │ gzip:  4.50 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.s3ymCZgY.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.e_bAx6bH.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.DF1PcbpX.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/2.BWasespn.js         0.66 kB │ gzip:  0.42 kB
.svelte-kit/output/client/_app/immutable/entry/app.CTfafcUh.js       1.29 kB │ gzip:  0.61 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DyhWWYnC.js          3.52 kB │ gzip:  1.53 kB
.svelte-kit/output/client/_app/immutable/chunks/D5oRBFfu.js          3.89 kB │ gzip:  1.83 kB
.svelte-kit/output/client/_app/immutable/chunks/D31uQfRh.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/nodes/3.BPt8o3-_.js         8.01 kB │ gzip:  2.58 kB
.svelte-kit/output/client/_app/immutable/chunks/5uCAYseK.js         12.23 kB │ gzip:  4.52 kB
.svelte-kit/output/client/_app/immutable/chunks/xquUMrxy.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DSY1UFAq.js         38.61 kB │ gzip: 14.99 kB

✓ built in 170ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
adapter_fallback_overwrites
Overwriting `dist/index.html` with fallback page. Consider using a different name for the fallback.
https://svelte.dev/e/kit/adapter_fallback_overwrites
Wrote site to "dist"
✔ done
vite v8.4.4 building client environment for production...
transforming...
✓ 16 modules transformed.
rendering chunks...
computing gzip size...
dist/download.js  24.11 kB │ gzip: 8.23 kB

✓ built in 46ms
built dist/download.js for static production shell
copied dist/download.js → .svelte-kit/output/client/download.js
finalized dist/index.html from /s/__ shell

> @cumulus-corner/download-portal@0.1.0 size
> node scripts/check-size.mjs

Download portal /s/<code> initial JS gzip (limit 35 KB):
  shell /agent/repos/cumulus-corner/web/download-portal/dist/index.html
  route /s/[code]
  JS 7.99 KB
  JS files: /download.js
Download portal /s/<code> initial CSS gzip (limit 15 KB):
  CSS 4.39 KB
  CSS files: inline <style> in shell
npm ci exit: 0
[exit code 0]

$ cd web/download-portal && npm run e2e

> @cumulus-corner/download-portal@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts

[WebServer] vite.config.ts (5:20) [UNRESOLVED_IMPORT] Could not resolve '@sveltejs/adapter-static' in vite.config.ts
[WebServer]    ╭─[ vite.config.ts:5:21 ]
[WebServer]    │
[WebServer]  5 │ import adapter from "@sveltejs/adapter-static";
[WebServer]    │                     ─────────────┬────────────  
[WebServer]    │                                  ╰────────────── Module not found, treating it as an external dependency
[WebServer] ───╯
[WebServer] 
[WebServer] vite.config.ts (6:26) [UNRESOLVED_IMPORT] Could not resolve '@sveltejs/kit/vite' in vite.config.ts
[WebServer]    ╭─[ vite.config.ts:6:27 ]
[WebServer]    │
[WebServer]  6 │ import { sveltekit } from "@sveltejs/kit/vite";
[WebServer]    │                           ──────────┬─────────  
[WebServer]    │                                     ╰─────────── Module not found, treating it as an external dependency
[WebServer] ───╯
[WebServer] 
[WebServer] vite.config.ts (7:24) [UNRESOLVED_IMPORT] Could not resolve '@tailwindcss/vite' in vite.config.ts
[WebServer]    ╭─[ vite.config.ts:7:25 ]
[WebServer]    │
[WebServer]  7 │ import tailwindcss from "@tailwindcss/vite";
[WebServer]    │                         ─────────┬─────────  
[WebServer]    │                                  ╰─────────── Module not found, treating it as an external dependency
[WebServer] ───╯
[WebServer] 
[WebServer] vite.config.ts (9:29) [UNRESOLVED_IMPORT] Could not resolve 'vitest/config' in vite.config.ts
[WebServer]    ╭─[ vite.config.ts:9:30 ]
[WebServer]    │
[WebServer]  9 │ import { defineConfig } from "vitest/config";
[WebServer]    │                              ───────┬───────  
[WebServer]    │                                     ╰───────── Module not found, treating it as an external dependency
[WebServer] ───╯
[WebServer] 
[WebServer] failed to load config from /agent/repos/cumulus-corner/web/customer-portal/pos/vite.config.ts
[WebServer] error during build:
[WebServer]   Error: Cannot find package '/agent/repos/cumulus-corner/web/customer-portal/pos/node_modules/@sveltejs/adapter-static/index.js' imported from /agent/repos/cumulus-corner/web/customer-portal/pos/node_modules/.vite-temp/vite.config.ts.timestamp-1797694090724-659adc02de62c.mjs
[WebServer]       at legacyMainResolve (node:internal/modules/esm/resolve:205:26)
[WebServer]       at packageResolve (node:internal/modules/esm/resolve:782:12)
[WebServer]       at moduleResolve (node:internal/modules/esm/resolve:859:18)
[WebServer]       at defaultResolve (node:internal/modules/esm/resolve:989:11)
[WebServer]       at #cachedDefaultResolve (node:internal/modules/esm/loader:747:20)
[WebServer]       at ModuleLoader.resolve (node:internal/modules/esm/loader:724:38)
[WebServer]       at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:320:38)
[WebServer]       at ModuleJob._link (node:internal/modules/esm/module_job:182:49) {
[WebServer]     code: 'ERR_MODULE_NOT_FOUND'
[WebServer]   }
Error: Process from config.webServer was not able to start. Exit code: 1
[exit code 1]

$ cd web/customer-portal/upload && npm ci && npm run check

> @cumulus-corner/upload-page@0.1.0 prepare
> svelte-kit sync


added 109 packages, and audited 110 packages in 4s

30 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

> @cumulus-corner/upload-page@0.1.0 check
> npm run typecheck && npm run test && npm run build && npm run size


> @cumulus-corner/upload-page@0.1.0 typecheck
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/customer-portal/upload
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings

> @cumulus-corner/upload-page@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/customer-portal/upload


 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  15:28:18
   Duration  344ms (transform 39ms, setup 0ms, import 166ms, tests 23ms, environment 0ms)


> @cumulus-corner/upload-page@0.1.0 build
> vite build && node scripts/build-upload-client.mjs && node scripts/inline-css.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 162 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.75 kB │ gzip:  0.50 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.BPjy_6B1.css    7.12 kB │ gzip:  2.09 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.23 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.13 kB │ gzip:  0.12 kB │ map:   0.32 kB
.svelte-kit/output/server/env.js                                        0.13 kB │ gzip:  0.12 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.25 kB │ gzip:  0.20 kB │ map:   0.32 kB
.svelte-kit/output/server/chunks/config.js                              0.71 kB │ gzip:  0.39 kB │ map:   1.16 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.90 kB │ map:   3.32 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 7.44 kB │ gzip:  2.68 kB │ map:  10.30 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 11.99 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/server.js                             62.31 kB │ gzip: 17.41 kB │ map: 171.64 kB
.svelte-kit/output/server/chunks/instance.js                          119.91 kB │ gzip: 32.48 kB │ map: 243.96 kB
.svelte-kit/output/server/chunks/internal.js                          151.42 kB │ gzip: 38.61 kB │ map: 327.76 kB

✓ built in 243ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 184 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.75 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0.BPjy_6B1.css       7.12 kB │ gzip:  2.09 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.DK78d0A5.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DtzHuTNK.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.BG9Gkjj_.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/entry/app.fWIUfr4F.js       1.17 kB │ gzip:  0.58 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/2.CuG7Opbi.js         3.51 kB │ gzip:  1.49 kB
.svelte-kit/output/client/_app/immutable/chunks/NMdkRfda.js          4.21 kB │ gzip:  1.71 kB
.svelte-kit/output/client/_app/immutable/chunks/81-AVK-K.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/DsUKYAX8.js         10.26 kB │ gzip:  4.12 kB
.svelte-kit/output/client/_app/immutable/chunks/sIzs8Hka.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/Ddd2b972.js         38.54 kB │ gzip: 14.96 kB

✓ built in 145ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "dist"
✔ done
vite v8.4.4 building client environment for production...
transforming...
✓ 6 modules transformed.
rendering chunks...
computing gzip size...
dist/upload.js  16.99 kB │ gzip: 6.10 kB

✓ built in 36ms
built dist/upload.js for static production shell
copied dist/upload.js → .svelte-kit/output/client/upload.js
finalized dist/index.html
finalized .svelte-kit/output/prerendered/pages/index.html (upload.js for preview)

> @cumulus-corner/upload-page@0.1.0 size
> node scripts/check-size.mjs

Upload page gzip (baseline HTML 3.23 KB, JS 5.92 KB; max HTML 6 KB, JS 6.21 KB):
  HTML 3.22 KB (limit 6.00 KB)
  JS   5.92 KB (limit 6.21 KB)
  JS files: ./upload.js
[exit code 0]

$ cd web/customer-portal/upload && npm run e2e

> @cumulus-corner/upload-page@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts


Running 32 tests using 1 worker

(node:5669) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   1 [iphone-webkit] › e2e/look.spec.ts:21:3 › look parity vs POS ticket page › primary, secondary choose-photos, and white roomio-card match ticket page (1.9s)
  ✓   2 [iphone-webkit] › e2e/look.spec.ts:61:3 › look parity vs POS ticket page › choose more photos secondary button matches ticket page (1.0s)
  ✓   3 [iphone-webkit] › e2e/look.spec.ts:79:3 › look parity vs POS ticket page › send more secondary button matches ticket page (3.1s)
  ✓   4 [iphone-webkit] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (1.1s)
  ✓   5 [iphone-webkit] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (1.0s)
  ✓   6 [iphone-webkit] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (1.0s)
  ✓   7 [iphone-webkit] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (1.0s)
  ✓   8 [iphone-webkit] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (4.6s)
  ✓   9 [iphone-webkit] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (6.3s)
  ✓  10 [iphone-webkit] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (1.1s)
  ✓  11 [iphone-webkit] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (1.2s)
  ✓  12 [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (1.1s)
  ✓  13 [iphone-webkit] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (1.0s)
  ✓  14 [iphone-webkit] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (2.0s)
  ✓  15 [iphone-webkit] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (1.3s)
  ✓  16 [iphone-webkit] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (1.0s)
(node:6666) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  17 [android-chromium] › e2e/look.spec.ts:21:3 › look parity vs POS ticket page › primary, secondary choose-photos, and white roomio-card match ticket page (1.4s)
  ✓  18 [android-chromium] › e2e/look.spec.ts:61:3 › look parity vs POS ticket page › choose more photos secondary button matches ticket page (1.1s)
  ✓  19 [android-chromium] › e2e/look.spec.ts:79:3 › look parity vs POS ticket page › send more secondary button matches ticket page (2.9s)
  ✓  20 [android-chromium] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (892ms)
  ✓  21 [android-chromium] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (897ms)
  ✓  22 [android-chromium] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (904ms)
  ✓  23 [android-chromium] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (890ms)
  ✓  24 [android-chromium] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (4.3s)
  ✓  25 [android-chromium] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (5.8s)
  ✓  26 [android-chromium] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (950ms)
  ✓  27 [android-chromium] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (980ms)
  ✓  28 [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (941ms)
  ✓  29 [android-chromium] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (958ms)
  ✓  30 [android-chromium] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (1.8s)
  ✓  31 [android-chromium] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (1.0s)
  ✓  32 [android-chromium] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (912ms)

  32 passed (1.1m)

Running 8 tests using 1 worker

(node:7076) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 [iphone-webkit] › e2e/fake-api.spec.ts:117:3 › fake PUBLIC_UPLOAD_API with routed backend › 404 invalid session (357ms)
  ✓  2 [iphone-webkit] › e2e/fake-api.spec.ts:124:3 › fake PUBLIC_UPLOAD_API with routed backend › 410 expired and closed screens (362ms)
  ✓  3 [iphone-webkit] › e2e/fake-api.spec.ts:134:3 › fake PUBLIC_UPLOAD_API with routed backend › 413 on create shows send error; 429 shows too-many message (1.0s)
  ✓  4 [iphone-webkit] › e2e/fake-api.spec.ts:150:3 › fake PUBLIC_UPLOAD_API with routed backend › PUT body JPEG 3840px orient6 without EXIF; PUT fails three times then Retry (4.5s)
(node:7328) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  5 [android-chromium] › e2e/fake-api.spec.ts:117:3 › fake PUBLIC_UPLOAD_API with routed backend › 404 invalid session (212ms)
  ✓  6 [android-chromium] › e2e/fake-api.spec.ts:124:3 › fake PUBLIC_UPLOAD_API with routed backend › 410 expired and closed screens (189ms)
  ✓  7 [android-chromium] › e2e/fake-api.spec.ts:134:3 › fake PUBLIC_UPLOAD_API with routed backend › 413 on create shows send error; 429 shows too-many message (421ms)
  ✓  8 [android-chromium] › e2e/fake-api.spec.ts:150:3 › fake PUBLIC_UPLOAD_API with routed backend › PUT body JPEG 3840px orient6 without EXIF; PUT fails three times then Retry (3.9s)

  8 passed (16.3s)
[exit code 0]

$ git ls-remote --heads origin
0a9cd8fc054ded86099d48ef2762e253b5c7b536	refs/heads/main
4ef3266401e6ab2f74d7a5a5622fc8e551e34e46	refs/heads/phone-pages-white
ef2e40c04d874e8d30877b0816288449ad89b4bd	refs/heads/phone-pages-white-dl
67db51eb08c6312472e3b7f1525f829dae26293b	refs/heads/phone-pages-white-e2e
0c252d4a19cfca79da2f1c6eefa2cd6c9bb3e476	refs/heads/phone-pages-white-ul
[exit code 0]

$ gh run list --branch phone-pages-white --limit 3
completed	success	Merge phone-pages-white-e2e at 67db51eb	checks	phone-pages-white	push	50503651809	10m39s	2026-12-19T15:15:19Z
[exit code 0]

$ git status --short
[exit code 0]

~~~
