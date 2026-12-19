# Download page

Tested commit: 465fa5d88993f397afefc83b4b4eb905a77ce048

~~~text

$ node --version
v22.24.0
[exit code 0]

$ cd web/download-portal && npm ci && npm run check

> @cumulus-corner/download-portal@0.1.0 prepare
> svelte-kit sync


added 104 packages, and audited 105 packages in 3s

29 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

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
      Tests  37 passed (37)
   Start at  09:39:49
   Duration  10.63s (transform 164ms, setup 0ms, import 330ms, tests 10.55s, environment 2ms)


> @cumulus-corner/download-portal@0.1.0 build
> vite build && node scripts/build-download-client.mjs && node scripts/finalize-shell.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 154 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           3.15 kB │ gzip:  0.54 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.DduTx4Wm.css    5.40 kB │ gzip:  1.85 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.13 kB │ gzip:  0.12 kB │ map:   0.32 kB
.svelte-kit/output/server/env.js                                        0.13 kB │ gzip:  0.12 kB
.svelte-kit/output/server/entries/pages/s/_code_/_page.ts.js            0.17 kB │ gzip:  0.15 kB │ map:   0.31 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.25 kB │ gzip:  0.20 kB │ map:   0.32 kB
.svelte-kit/output/server/chunks/config.js                              0.72 kB │ gzip:  0.40 kB │ map:   1.17 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 0.81 kB │ gzip:  0.42 kB │ map:   0.86 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/lang.js                                4.07 kB │ gzip:  1.80 kB │ map:   7.09 kB
.svelte-kit/output/server/entries/pages/s/_code_/_page.svelte.js        5.88 kB │ gzip:  1.47 kB │ map:   7.64 kB
.svelte-kit/output/server/chunks/server.js                             41.25 kB │ gzip: 11.52 kB │ map: 126.88 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.02 kB │ gzip: 32.51 kB │ map: 243.91 kB

✓ built in 178ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 195 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        4.46 kB │ gzip:  0.74 kB
.svelte-kit/output/client/_app/immutable/assets/0.DduTx4Wm.css       5.40 kB │ gzip:  1.85 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.CX3KOUtY.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.e_bAx6bH.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.DF1PcbpX.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/2.CVVI5b0K.js         0.66 kB │ gzip:  0.42 kB
.svelte-kit/output/client/_app/immutable/entry/app.DV1pZvn8.js       1.29 kB │ gzip:  0.62 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/_nWDQXjS.js          3.51 kB │ gzip:  1.53 kB
.svelte-kit/output/client/_app/immutable/chunks/A25dOd2r.js          3.88 kB │ gzip:  1.83 kB
.svelte-kit/output/client/_app/immutable/chunks/D31uQfRh.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/nodes/3.B1VxJFBU.js         7.37 kB │ gzip:  2.47 kB
.svelte-kit/output/client/_app/immutable/chunks/Bakk3pwg.js          8.59 kB │ gzip:  3.14 kB
.svelte-kit/output/client/_app/immutable/chunks/xquUMrxy.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DSY1UFAq.js         38.61 kB │ gzip: 14.99 kB

✓ built in 149ms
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
✓ 13 modules transformed.
rendering chunks...
computing gzip size...
dist/download.js  19.50 kB │ gzip: 6.77 kB

✓ built in 33ms
built dist/download.js for static production shell
copied dist/download.js → .svelte-kit/output/client/download.js
finalized dist/index.html from /s/__ shell

> @cumulus-corner/download-portal@0.1.0 size
> node scripts/check-size.mjs

Download portal /s/<code> initial JS gzip (limit 35 KB):
  shell /agent/repos/cumulus-corner/web/download-portal/dist/index.html
  route /s/[code]
  JS 6.58 KB
  JS files: /download.js
[exit code 0]

$ cd web/download-portal && npm run e2e

> @cumulus-corner/download-portal@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts

[WebServer] adapter_fallback_overwrites
[WebServer] Overwriting `dist/index.html` with fallback page. Consider using a different name for the fallback.
[WebServer] https://svelte.dev/e/kit/adapter_fallback_overwrites

Running 28 tests using 1 worker

(node:4669) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   1 [iphone-webkit] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots (550ms)
  ✓   2 [iphone-webkit] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready (10.9s)
  ✓   3 [iphone-webkit] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all (980ms)
  ✓   4 [iphone-webkit] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner (495ms)
  ✓   5 [iphone-webkit] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready (642ms)
  ✓   6 [iphone-webkit] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session (518ms)
  ✓   7 [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 (518ms)
  ✓   8 [iphone-webkit] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 (498ms)
  ✓   9 [iphone-webkit] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry (1.3s)
  ✓  10 [iphone-webkit] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload (957ms)
  ✓  11 [iphone-webkit] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false (595ms)
  ✓  12 [iphone-webkit] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note (502ms)
  ✓  13 [iphone-webkit] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin (525ms)
  ✓  14 [iphone-webkit] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page (2.5s)
(node:5430) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  15 [android-chromium] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots (417ms)
  ✓  16 [android-chromium] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready (10.7s)
  ✓  17 [android-chromium] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all (981ms)
  ✓  18 [android-chromium] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner (394ms)
  ✓  19 [android-chromium] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready (966ms)
  ✓  20 [android-chromium] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session (383ms)
  ✓  21 [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 (367ms)
  ✓  22 [android-chromium] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 (374ms)
  ✓  23 [android-chromium] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry (1.7s)
  ✓  24 [android-chromium] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload (1.3s)
  ✓  25 [android-chromium] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false (460ms)
  ✓  26 [android-chromium] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note (886ms)
  ✓  27 [android-chromium] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin (435ms)
  ✓  28 [android-chromium] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page (2.9s)

  28 passed (52.9s)
[WebServer] adapter_fallback_overwrites
[WebServer] Overwriting `dist/index.html` with fallback page. Consider using a different name for the fallback.
[WebServer] https://svelte.dev/e/kit/adapter_fallback_overwrites

Running 30 tests using 1 worker

(node:5893) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   1 [iphone-webkit] › e2e/fake-api.spec.ts:20:3 › fake download API (PUBLIC_DOWNLOAD_API set) › shell loads against contract API (305ms)
  ✓   2 [iphone-webkit] › e2e/fake-api.spec.ts:27:3 › fake download API (PUBLIC_DOWNLOAD_API set) › processing becomes ready (10.6s)
  ✓   3 [iphone-webkit] › e2e/fake-api.spec.ts:34:3 › fake download API (PUBLIC_DOWNLOAD_API set) › ready gallery, video overlay, download all (468ms)
  ✓   4 [iphone-webkit] › e2e/fake-api.spec.ts:43:3 › fake download API (PUBLIC_DOWNLOAD_API set) › locked previews and banner (227ms)
  ✓   5 [iphone-webkit] › e2e/fake-api.spec.ts:50:3 › fake download API (PUBLIC_DOWNLOAD_API set) › unlock flow through payment to ready (6.7s)
  ✓   6 [iphone-webkit] › e2e/fake-api.spec.ts:60:3 › fake download API (PUBLIC_DOWNLOAD_API set) › expired session (202ms)
  ✓   7 [iphone-webkit] › e2e/fake-api.spec.ts:66:3 › fake download API (PUBLIC_DOWNLOAD_API set) › unknown code 404 (195ms)
  ✓   8 [iphone-webkit] › e2e/fake-api.spec.ts:72:3 › fake download API (PUBLIC_DOWNLOAD_API set) › too many requests 429 (224ms)
  ✓   9 [iphone-webkit] › e2e/fake-api.spec.ts:78:3 › fake download API (PUBLIC_DOWNLOAD_API set) › network failure then retry (274ms)
  ✓  10 [iphone-webkit] › e2e/fake-api.spec.ts:94:3 › fake download API (PUBLIC_DOWNLOAD_API set) › offline code then retry (274ms)
  ✓  11 [iphone-webkit] › e2e/fake-api.spec.ts:101:3 › fake download API (PUBLIC_DOWNLOAD_API set) › language toggle remembered after reload (346ms)
  ✓  12 [iphone-webkit] › e2e/fake-api.spec.ts:112:3 › fake download API (PUBLIC_DOWNLOAD_API set) › save uses download fallback when canShare is false (291ms)
  ✓  13 [iphone-webkit] › e2e/fake-api.spec.ts:123:3 › fake download API (PUBLIC_DOWNLOAD_API set) › robots noindex, referrer, robots.txt, no mock note (203ms)
  ✓  14 [iphone-webkit] › e2e/fake-api.spec.ts:134:3 › fake download API (PUBLIC_DOWNLOAD_API set) › no requests outside page and API hosts (192ms)
  ✓  15 [iphone-webkit] › e2e/fake-api.spec.ts:141:3 › fake download API (PUBLIC_DOWNLOAD_API set) › text and tap targets at least as large as upload page (1.2s)
(node:6688) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  16 [android-chromium] › e2e/fake-api.spec.ts:20:3 › fake download API (PUBLIC_DOWNLOAD_API set) › shell loads against contract API (161ms)
  ✓  17 [android-chromium] › e2e/fake-api.spec.ts:27:3 › fake download API (PUBLIC_DOWNLOAD_API set) › processing becomes ready (10.4s)
  ✓  18 [android-chromium] › e2e/fake-api.spec.ts:34:3 › fake download API (PUBLIC_DOWNLOAD_API set) › ready gallery, video overlay, download all (211ms)
  ✓  19 [android-chromium] › e2e/fake-api.spec.ts:43:3 › fake download API (PUBLIC_DOWNLOAD_API set) › locked previews and banner (114ms)
  ✓  20 [android-chromium] › e2e/fake-api.spec.ts:50:3 › fake download API (PUBLIC_DOWNLOAD_API set) › unlock flow through payment to ready (6.5s)
  ✓  21 [android-chromium] › e2e/fake-api.spec.ts:60:3 › fake download API (PUBLIC_DOWNLOAD_API set) › expired session (115ms)
  ✓  22 [android-chromium] › e2e/fake-api.spec.ts:66:3 › fake download API (PUBLIC_DOWNLOAD_API set) › unknown code 404 (104ms)
  ✓  23 [android-chromium] › e2e/fake-api.spec.ts:72:3 › fake download API (PUBLIC_DOWNLOAD_API set) › too many requests 429 (93ms)
  ✓  24 [android-chromium] › e2e/fake-api.spec.ts:78:3 › fake download API (PUBLIC_DOWNLOAD_API set) › network failure then retry (182ms)
  ✓  25 [android-chromium] › e2e/fake-api.spec.ts:94:3 › fake download API (PUBLIC_DOWNLOAD_API set) › offline code then retry (169ms)
  ✓  26 [android-chromium] › e2e/fake-api.spec.ts:101:3 › fake download API (PUBLIC_DOWNLOAD_API set) › language toggle remembered after reload (178ms)
  ✓  27 [android-chromium] › e2e/fake-api.spec.ts:112:3 › fake download API (PUBLIC_DOWNLOAD_API set) › save uses download fallback when canShare is false (211ms)
  ✓  28 [android-chromium] › e2e/fake-api.spec.ts:123:3 › fake download API (PUBLIC_DOWNLOAD_API set) › robots noindex, referrer, robots.txt, no mock note (125ms)
  ✓  29 [android-chromium] › e2e/fake-api.spec.ts:134:3 › fake download API (PUBLIC_DOWNLOAD_API set) › no requests outside page and API hosts (94ms)
  ✓  30 [android-chromium] › e2e/fake-api.spec.ts:141:3 › fake download API (PUBLIC_DOWNLOAD_API set) › text and tap targets at least as large as upload page (1.1s)

  30 passed (50.4s)
[exit code 0]

$ cd web/customer-portal/upload && npm ci && npm run check

> @cumulus-corner/upload-page@0.1.0 prepare
> svelte-kit sync


added 109 packages, and audited 110 packages in 3s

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
   Start at  09:41:54
   Duration  234ms (transform 31ms, setup 0ms, import 112ms, tests 16ms, environment 0ms)


> @cumulus-corner/upload-page@0.1.0 build
> vite build && node scripts/build-upload-client.mjs && node scripts/inline-css.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 162 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.75 kB │ gzip:  0.50 kB
.svelte-kit/output/server/_app/immutable/assets/_layout._gl6iza1.css    4.26 kB │ gzip:  1.61 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.23 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.13 kB │ gzip:  0.12 kB │ map:   0.32 kB
.svelte-kit/output/server/env.js                                        0.13 kB │ gzip:  0.12 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.25 kB │ gzip:  0.20 kB │ map:   0.32 kB
.svelte-kit/output/server/chunks/config.js                              0.71 kB │ gzip:  0.39 kB │ map:   1.16 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.90 kB │ map:   3.32 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 7.25 kB │ gzip:  2.63 kB │ map:  10.11 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 11.99 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/server.js                             62.31 kB │ gzip: 17.41 kB │ map: 171.64 kB
.svelte-kit/output/server/chunks/instance.js                          119.91 kB │ gzip: 32.49 kB │ map: 243.96 kB
.svelte-kit/output/server/chunks/internal.js                          151.42 kB │ gzip: 38.61 kB │ map: 327.76 kB

✓ built in 164ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 184 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.75 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0._gl6iza1.css       4.26 kB │ gzip:  1.61 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BZNOBeGB.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DtzHuTNK.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.BG9Gkjj_.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/entry/app.DPcT7AnC.js       1.17 kB │ gzip:  0.58 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/2.CXfiTCLs.js         3.32 kB │ gzip:  1.44 kB
.svelte-kit/output/client/_app/immutable/chunks/NMdkRfda.js          4.21 kB │ gzip:  1.71 kB
.svelte-kit/output/client/_app/immutable/chunks/81-AVK-K.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/DJwQnS8p.js          9.54 kB │ gzip:  3.86 kB
.svelte-kit/output/client/_app/immutable/chunks/sIzs8Hka.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/Ddd2b972.js         38.54 kB │ gzip: 14.96 kB

✓ built in 117ms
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
dist/upload.js  16.21 kB │ gzip: 5.83 kB

✓ built in 30ms
built dist/upload.js for static production shell
copied dist/upload.js → .svelte-kit/output/client/upload.js
finalized dist/index.html
finalized .svelte-kit/output/prerendered/pages/index.html (upload.js for preview)

> @cumulus-corner/upload-page@0.1.0 size
> node scripts/check-size.mjs

Upload page gzip (baseline HTML 2.7 KB, JS 5.4 KB, max +15%):
  HTML 2.73 KB (limit 3.10 KB)
  JS   5.65 KB (limit 6.21 KB)
  JS files: ./upload.js
[exit code 0]

$ git status --short
?? agent-reports/
[exit code 0]
~~~

## What I changed

- **Contract files:** `shared-contracts/api/download.md`, `download.en.md`, `download.openapi.yaml`, and `shared-contracts/schemas/download.schema.json` describing the public download API and session payload.
- **upload.md path fix:** Corrected cross-references in `shared-contracts/api/upload.md` and `upload.en.md` to point at the download contract docs.
- **download-portal app:** New SvelteKit app under `web/download-portal` (routes, client bundle, i18n, session-state UI).
- **mock and fake API:** In-app mock (`src/lib/mock.ts`) plus `scripts/fake-download-api.mjs` for local and e2e parity with the contract.
- **screens:** Download session page at `/s/<code>` with locked/unlocked/expired/invalid flows, gallery, VietQR unlock, and copy-link behavior.
- **tests:** Vitest unit/contract tests and Playwright e2e (`e2e/mock.spec.ts`, `e2e/fake-api.spec.ts`) including upload tap-parity helpers.
- **README:** `web/download-portal/README.md` and `README.en.md` (preview, e2e, env).
- **size limit:** `scripts/check-size.mjs` enforces HTML/JS gzip budgets (including `/s/` shell and `download.js`).
- **Tested commit:** `465fa5d88993f397afefc83b4b4eb905a77ce048`
