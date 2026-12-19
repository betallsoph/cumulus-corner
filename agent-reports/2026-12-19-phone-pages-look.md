# Phone pages look

Tested commit: 982a11148eabded7a4cf6b3cc52a71f23076589e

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
   Start at  12:52:41
   Duration  12.38s (transform 183ms, setup 0ms, import 335ms, tests 12.29s, environment 2ms)


> @cumulus-corner/download-portal@0.1.0 build
> vite build && node scripts/build-download-client.mjs && node scripts/finalize-shell.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 157 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           3.15 kB │ gzip:  0.54 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.C14h16B1.css   18.58 kB │ gzip:  4.66 kB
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

✓ built in 257ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 198 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        4.46 kB │ gzip:  0.74 kB
.svelte-kit/output/client/_app/immutable/assets/0.C14h16B1.css      18.58 kB │ gzip:  4.66 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.D066r0k0.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.e_bAx6bH.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.DF1PcbpX.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/2.DDyCod3u.js         0.66 kB │ gzip:  0.42 kB
.svelte-kit/output/client/_app/immutable/entry/app.BM1X-rlf.js       1.29 kB │ gzip:  0.61 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DyhWWYnC.js          3.52 kB │ gzip:  1.53 kB
.svelte-kit/output/client/_app/immutable/chunks/CFrMSsmG.js          3.89 kB │ gzip:  1.83 kB
.svelte-kit/output/client/_app/immutable/chunks/D31uQfRh.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/nodes/3.COySts85.js         8.01 kB │ gzip:  2.58 kB
.svelte-kit/output/client/_app/immutable/chunks/C8_G0OP1.js         12.26 kB │ gzip:  4.54 kB
.svelte-kit/output/client/_app/immutable/chunks/xquUMrxy.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DSY1UFAq.js         38.61 kB │ gzip: 14.99 kB

✓ built in 196ms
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
dist/download.js  24.14 kB │ gzip: 8.25 kB

✓ built in 36ms
built dist/download.js for static production shell
copied dist/download.js → .svelte-kit/output/client/download.js
finalized dist/index.html from /s/__ shell

> @cumulus-corner/download-portal@0.1.0 size
> node scripts/check-size.mjs

Download portal /s/<code> initial JS gzip (limit 35 KB):
  shell /agent/repos/cumulus-corner/web/download-portal/dist/index.html
  route /s/[code]
  JS 8.01 KB
  JS files: /download.js
Download portal /s/<code> initial CSS gzip (limit 15 KB):
  CSS 4.54 KB
  CSS files: inline <style> in shell
[exit code 0]

$ cd web/download-portal && npm run e2e

> @cumulus-corner/download-portal@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts

[WebServer] npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
[WebServer] adapter_fallback_overwrites
[WebServer] Overwriting `dist/index.html` with fallback page. Consider using a different name for the fallback.
[WebServer] https://svelte.dev/e/kit/adapter_fallback_overwrites

Running 38 tests using 1 worker

(node:3258) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   1 [iphone-webkit] › e2e/look.spec.ts:15:3 › look parity with ticket page (getComputedStyle) › primary button and card match ticket page (1ms)
(node:3567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   2 [iphone-webkit] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots (1ms)
(node:3876) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   3 [iphone-webkit] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready (1ms)
(node:4185) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   4 [iphone-webkit] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all (1ms)
(node:4494) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   5 [iphone-webkit] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner (1ms)
(node:4803) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   6 [iphone-webkit] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready (1ms)
(node:5112) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   7 [iphone-webkit] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session (1ms)
(node:5421) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   8 [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 (1ms)
(node:5730) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   9 [iphone-webkit] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 (1ms)
(node:6039) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  10 [iphone-webkit] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry (1ms)
(node:6348) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  11 [iphone-webkit] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload (1ms)
(node:6657) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  12 [iphone-webkit] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false (1ms)
(node:6966) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  13 [iphone-webkit] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note (1ms)
(node:7275) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  14 [iphone-webkit] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin (2ms)
(node:7584) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  15 [iphone-webkit] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page (1ms)
(node:7893) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  16 [iphone-webkit] › e2e/save.spec.ts:40:3 › Save / Web Share › prepared Save calls share once without fetching on click (1ms)
(node:8202) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  17 [iphone-webkit] › e2e/save.spec.ts:64:3 › Save / Web Share › NotAllowedError shows tap-again state (1ms)
(node:8511) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  18 [iphone-webkit] › e2e/save.spec.ts:82:3 › Save / Web Share › 403 refetch during prepare keeps preparing label disabled (1ms)
(node:8820) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  19 [iphone-webkit] › e2e/save.spec.ts:111:3 › Save / Web Share › failed fetch shows error message and retry (1ms)
(node:9129) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  20 [android-chromium] › e2e/look.spec.ts:15:3 › look parity with ticket page (getComputedStyle) › primary button and card match ticket page (732ms)
  ✓  21 [android-chromium] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots (404ms)
  ✓  22 [android-chromium] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready (10.7s)
  ✓  23 [android-chromium] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all (519ms)
  ✓  24 [android-chromium] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner (395ms)
  ✓  25 [android-chromium] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready (465ms)
  ✓  26 [android-chromium] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session (382ms)
  ✓  27 [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 (374ms)
  ✓  28 [android-chromium] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 (369ms)
  ✓  29 [android-chromium] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry (1.2s)
  ✓  30 [android-chromium] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload (1.2s)
  ✓  31 [android-chromium] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false (488ms)
  ✓  32 [android-chromium] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note (396ms)
  ✓  33 [android-chromium] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin (417ms)
  ✓  34 [android-chromium] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page (2.4s)
  ✓  35 [android-chromium] › e2e/save.spec.ts:40:3 › Save / Web Share › prepared Save calls share once without fetching on click (511ms)
  ✓  36 [android-chromium] › e2e/save.spec.ts:64:3 › Save / Web Share › NotAllowedError shows tap-again state (546ms)
  ✓  37 [android-chromium] › e2e/save.spec.ts:82:3 › Save / Web Share › 403 refetch during prepare keeps preparing label disabled (1.2s)
  ✓  38 [android-chromium] › e2e/save.spec.ts:111:3 › Save / Web Share › failed fetch shows error message and retry (508ms)


  1) [iphone-webkit] › e2e/look.spec.ts:15:3 › look parity with ticket page (getComputedStyle) › primary button and card match ticket page 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/look-look-parity-with-tick-0cc32--and-card-match-ticket-page-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/look-look-parity-with-tick-0cc32--and-card-match-ticket-page-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/look-look-parity-with-tick-0cc32--and-card-match-ticket-page-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [iphone-webkit] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-c857c-s-and-download-client-boots-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-c857c-s-and-download-client-boots-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-c857c-s-and-download-client-boots-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  3) [iphone-webkit] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-6dabd-et-processing-becomes-ready-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-6dabd-et-processing-becomes-ready-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-6dabd-et-processing-becomes-ready-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  4) [iphone-webkit] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-5c584--video-overlay-download-all-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-5c584--video-overlay-download-all-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-5c584--video-overlay-download-all-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  5) [iphone-webkit] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-0b1bb--locked-previews-and-banner-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-0b1bb--locked-previews-and-banner-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-0b1bb--locked-previews-and-banner-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  6) [iphone-webkit] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-edce2-ow-through-payment-to-ready-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-edce2-ow-through-payment-to-ready-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-edce2-ow-through-payment-to-ready-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  7) [iphone-webkit] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-expired-session-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-expired-session-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-expired-session-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  8) [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-unknown-code-404-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-unknown-code-404-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-unknown-code-404-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  9) [iphone-webkit] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-2b5c2-unset-too-many-requests-429-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-2b5c2-unset-too-many-requests-429-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-2b5c2-unset-too-many-requests-429-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  10) [iphone-webkit] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-offline-then-retry-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-offline-then-retry-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNLOAD-API-unset-offline-then-retry-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  11) [iphone-webkit] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-fd3e4-gle-remembered-after-reload-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-fd3e4-gle-remembered-after-reload-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-fd3e4-gle-remembered-after-reload-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  12) [iphone-webkit] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-19945-back-when-canShare-is-false-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-19945-back-when-canShare-is-false-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-19945-back-when-canShare-is-false-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  13) [iphone-webkit] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-d9609-ferrer-robots-txt-mock-note-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-d9609-ferrer-robots-txt-mock-note-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-d9609-ferrer-robots-txt-mock-note-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  14) [iphone-webkit] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-505da-equests-outside-page-origin-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-505da-equests-outside-page-origin-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-505da-equests-outside-page-origin-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  15) [iphone-webkit] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-DOWNL-47d0d-ast-as-large-as-upload-page-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-DOWNL-47d0d-ast-as-large-as-upload-page-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-DOWNL-47d0d-ast-as-large-as-upload-page-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  16) [iphone-webkit] › e2e/save.spec.ts:40:3 › Save / Web Share › prepared Save calls share once without fetching on click 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/save-Save-Web-Share-prepar-57af1-e-without-fetching-on-click-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/save-Save-Web-Share-prepar-57af1-e-without-fetching-on-click-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/save-Save-Web-Share-prepar-57af1-e-without-fetching-on-click-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  17) [iphone-webkit] › e2e/save.spec.ts:64:3 › Save / Web Share › NotAllowedError shows tap-again state 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/save-Save-Web-Share-NotAllowedError-shows-tap-again-state-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/save-Save-Web-Share-NotAllowedError-shows-tap-again-state-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/save-Save-Web-Share-NotAllowedError-shows-tap-again-state-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  18) [iphone-webkit] › e2e/save.spec.ts:82:3 › Save / Web Share › 403 refetch during prepare keeps preparing label disabled 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/save-Save-Web-Share-403-re-4ac9f-ps-preparing-label-disabled-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/save-Save-Web-Share-403-re-4ac9f-ps-preparing-label-disabled-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/save-Save-Web-Share-403-re-4ac9f-ps-preparing-label-disabled-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  19) [iphone-webkit] › e2e/save.spec.ts:111:3 › Save / Web Share › failed fetch shows error message and retry 

    Error: browserType.launch: 
    ╔══════════════════════════════════════════════════════╗
    ║ Host system is missing dependencies to run browsers. ║
    ║ Please install them with the following command:      ║
    ║                                                      ║
    ║     sudo npx playwright install-deps                 ║
    ║                                                      ║
    ║ Alternatively, use apt:                              ║
    ║     sudo apt-get install libxslt1.1\                 ║
    ║         libevent-2.1-7t64\                           ║
    ║         libgstreamer-plugins-base1.0-0\              ║
    ║         libgstreamer-gl1.0-0\                        ║
    ║         libgstreamer-plugins-bad1.0-0\               ║
    ║         libavif16\                                   ║
    ║         libharfbuzz-icu0\                            ║
    ║         libwayland-server0\                          ║
    ║         libmanette-0.2-0\                            ║
    ║         libhyphen0                                   ║
    ║                                                      ║
    ║ <3 Playwright Team                                   ║
    ╚══════════════════════════════════════════════════════╝

    Error Context: test-results/save-Save-Web-Share-failed-932cd-ows-error-message-and-retry-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/save-Save-Web-Share-failed-932cd-ows-error-message-and-retry-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/save-Save-Web-Share-failed-932cd-ows-error-message-and-retry-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  19 failed
    [iphone-webkit] › e2e/look.spec.ts:15:3 › look parity with ticket page (getComputedStyle) › primary button and card match ticket page 
    [iphone-webkit] › e2e/mock.spec.ts:16:3 › mock API (PUBLIC_DOWNLOAD_API unset) › shell loads and download client boots 
    [iphone-webkit] › e2e/mock.spec.ts:23:3 › mock API (PUBLIC_DOWNLOAD_API unset) › processing becomes ready 
    [iphone-webkit] › e2e/mock.spec.ts:31:3 › mock API (PUBLIC_DOWNLOAD_API unset) › ready gallery, video overlay, download all 
    [iphone-webkit] › e2e/mock.spec.ts:45:3 › mock API (PUBLIC_DOWNLOAD_API unset) › locked previews and banner 
    [iphone-webkit] › e2e/mock.spec.ts:53:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unlock flow through payment to ready 
    [iphone-webkit] › e2e/mock.spec.ts:74:3 › mock API (PUBLIC_DOWNLOAD_API unset) › expired session 
    [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_DOWNLOAD_API unset) › unknown code 404 
    [iphone-webkit] › e2e/mock.spec.ts:87:3 › mock API (PUBLIC_DOWNLOAD_API unset) › too many requests 429 
    [iphone-webkit] › e2e/mock.spec.ts:93:3 › mock API (PUBLIC_DOWNLOAD_API unset) › offline then retry 
    [iphone-webkit] › e2e/mock.spec.ts:100:3 › mock API (PUBLIC_DOWNLOAD_API unset) › language toggle remembered after reload 
    [iphone-webkit] › e2e/mock.spec.ts:111:3 › mock API (PUBLIC_DOWNLOAD_API unset) › save uses download fallback when canShare is false 
    [iphone-webkit] › e2e/mock.spec.ts:122:3 › mock API (PUBLIC_DOWNLOAD_API unset) › robots noindex, referrer, robots.txt, mock note 
    [iphone-webkit] › e2e/mock.spec.ts:133:3 › mock API (PUBLIC_DOWNLOAD_API unset) › no requests outside page origin 
    [iphone-webkit] › e2e/mock.spec.ts:141:3 › mock API (PUBLIC_DOWNLOAD_API unset) › text and tap targets at least as large as upload page 
    [iphone-webkit] › e2e/save.spec.ts:40:3 › Save / Web Share › prepared Save calls share once without fetching on click 
    [iphone-webkit] › e2e/save.spec.ts:64:3 › Save / Web Share › NotAllowedError shows tap-again state 
    [iphone-webkit] › e2e/save.spec.ts:82:3 › Save / Web Share › 403 refetch during prepare keeps preparing label disabled 
    [iphone-webkit] › e2e/save.spec.ts:111:3 › Save / Web Share › failed fetch shows error message and retry 
  19 passed (50.8s)
[exit code 1]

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
   Start at  12:53:55
   Duration  225ms (transform 29ms, setup 0ms, import 108ms, tests 14ms, environment 0ms)


> @cumulus-corner/upload-page@0.1.0 build
> vite build && node scripts/build-upload-client.mjs && node scripts/inline-css.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 162 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.75 kB │ gzip:  0.50 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.C2i8Kl5i.css    7.14 kB │ gzip:  2.10 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.23 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.13 kB │ gzip:  0.12 kB │ map:   0.32 kB
.svelte-kit/output/server/env.js                                        0.13 kB │ gzip:  0.12 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.25 kB │ gzip:  0.20 kB │ map:   0.32 kB
.svelte-kit/output/server/chunks/config.js                              0.71 kB │ gzip:  0.39 kB │ map:   1.16 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.90 kB │ map:   3.32 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 7.43 kB │ gzip:  2.68 kB │ map:  10.29 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 11.99 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/server.js                             62.31 kB │ gzip: 17.41 kB │ map: 171.64 kB
.svelte-kit/output/server/chunks/instance.js                          119.91 kB │ gzip: 32.49 kB │ map: 243.96 kB
.svelte-kit/output/server/chunks/internal.js                          151.42 kB │ gzip: 38.61 kB │ map: 327.76 kB

✓ built in 181ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 184 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.75 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0.C2i8Kl5i.css       7.14 kB │ gzip:  2.10 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/P3Pd_6ND.js          0.22 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/0.DI6JYvxY.js         0.24 kB │ gzip:  0.19 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DtzHuTNK.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.BG9Gkjj_.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/entry/app.EUjyL2qJ.js       1.17 kB │ gzip:  0.58 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/2.BRCFy2Xe.js         3.50 kB │ gzip:  1.48 kB
.svelte-kit/output/client/_app/immutable/chunks/NMdkRfda.js          4.21 kB │ gzip:  1.71 kB
.svelte-kit/output/client/_app/immutable/chunks/81-AVK-K.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/DsUKYAX8.js         10.26 kB │ gzip:  4.12 kB
.svelte-kit/output/client/_app/immutable/chunks/sIzs8Hka.js         37.66 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/Ddd2b972.js         38.54 kB │ gzip: 14.96 kB

✓ built in 118ms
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

✓ built in 34ms
built dist/upload.js for static production shell
copied dist/upload.js → .svelte-kit/output/client/upload.js
finalized dist/index.html
finalized .svelte-kit/output/prerendered/pages/index.html (upload.js for preview)

> @cumulus-corner/upload-page@0.1.0 size
> node scripts/check-size.mjs

Upload page gzip (baseline HTML 3.23 KB, JS 5.92 KB; max HTML 6 KB, JS 6.21 KB):
  HTML 3.23 KB (limit 6.00 KB)
  JS   5.92 KB (limit 6.21 KB)
  JS files: ./upload.js
[exit code 0]

$ cd web/customer-portal/upload && npm run e2e

> @cumulus-corner/upload-page@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts


Running 28 tests using 1 worker

(node:9833) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

> @cumulus-corner/pos-page@0.1.0 build
> vite build

(node:9858) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
vite v8.4.4 building ssr environment for production...
transforming...
✓ 181 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.90 kB │ gzip:  0.53 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.C_FYm4r7.css   46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.20 kB │ gzip:  0.18 kB │ map:   0.30 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   1.35 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 1.57 kB │ gzip:  0.67 kB │ map:  29.48 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/scenarios.js                           3.23 kB │ gzip:  1.03 kB │ map:   7.82 kB
.svelte-kit/output/server/chunks/pos-mock.js                           14.71 kB │ gzip:  4.44 kB │ map:  25.72 kB
.svelte-kit/output/server/chunks/server.js                             40.94 kB │ gzip: 11.45 kB │ map: 126.73 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.23 kB │ gzip: 32.58 kB │ map: 244.17 kB

✓ built in 361ms
Analysing routes
(node:9858) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 231 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.77 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0.C_FYm4r7.css      46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DBFA25qn.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.C-Z7pRvR.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BAtElVtd.js         0.87 kB │ gzip:  0.54 kB
.svelte-kit/output/client/_app/immutable/chunks/C9qepgkI.js          0.98 kB │ gzip:  0.47 kB
.svelte-kit/output/client/_app/immutable/entry/app.4u-zhiJR.js       1.22 kB │ gzip:  0.60 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DJcCsWJb.js          2.53 kB │ gzip:  0.94 kB
.svelte-kit/output/client/_app/immutable/chunks/DAUPGDmg.js          4.38 kB │ gzip:  1.96 kB
.svelte-kit/output/client/_app/immutable/chunks/CWFdqGeG.js          7.37 kB │ gzip:  2.99 kB
.svelte-kit/output/client/_app/immutable/chunks/BqxAQTQF.js         37.66 kB │ gzip: 13.97 kB
.svelte-kit/output/client/_app/immutable/chunks/_X1O7rtq.js         53.00 kB │ gzip: 20.48 kB
.svelte-kit/output/client/_app/immutable/nodes/2.CXKmcmUj.js        82.50 kB │ gzip: 26.25 kB

✓ built in 316ms
(node:9858) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
  ✘   1 [iphone-webkit] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles (1ms)
(node:9940) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   2 [iphone-webkit] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (1ms)
(node:9952) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   3 [iphone-webkit] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (1ms)
(node:9964) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   4 [iphone-webkit] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (1ms)
(node:9976) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   5 [iphone-webkit] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (1ms)
(node:9988) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   6 [iphone-webkit] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (1ms)
(node:10000) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   7 [iphone-webkit] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (1ms)
(node:10012) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   8 [iphone-webkit] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (1ms)
(node:10024) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   9 [iphone-webkit] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (1ms)
(node:10036) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  10 [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (1ms)
(node:10048) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  11 [iphone-webkit] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (1ms)
(node:10060) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  12 [iphone-webkit] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (1ms)
(node:10072) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  13 [iphone-webkit] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (1ms)
(node:10084) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  14 [iphone-webkit] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (1ms)
(node:10096) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  15 [android-chromium] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles (1ms)
(node:10108) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  16 [android-chromium] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (1ms)
(node:10120) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  17 [android-chromium] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (1ms)
(node:10132) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  18 [android-chromium] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (2ms)
(node:10144) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  19 [android-chromium] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (2ms)
(node:10156) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  20 [android-chromium] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (1ms)
(node:10168) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  21 [android-chromium] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (1ms)
(node:10180) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  22 [android-chromium] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (1ms)
(node:10192) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  23 [android-chromium] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (1ms)
(node:10204) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  24 [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (1ms)
(node:10216) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  25 [android-chromium] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (1ms)
(node:10228) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  26 [android-chromium] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (1ms)
(node:10240) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  27 [android-chromium] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (1ms)
(node:10252) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  28 [android-chromium] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (1ms)


  1) [iphone-webkit] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [iphone-webkit] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  3) [iphone-webkit] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  4) [iphone-webkit] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  5) [iphone-webkit] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  6) [iphone-webkit] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  7) [iphone-webkit] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  8) [iphone-webkit] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  9) [iphone-webkit] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  10) [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  11) [iphone-webkit] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  12) [iphone-webkit] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  13) [iphone-webkit] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  14) [iphone-webkit] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-iphone-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-iphone-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-iphone-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  15) [android-chromium] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/look-look-parity-vs-POS-ti-5f968-ticket-page-computed-styles-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  16) [android-chromium] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-9013e-label-countdown-mock-notice-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  17) [android-chromium] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOAD-API-unset-invalid-QR-not-usable-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  18) [android-chromium] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-306a7-xpired-session-code-expired-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  19) [android-chromium] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-761a1--closed-photo-session-ended-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  20) [android-chromium] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-7172a--upload-fails-then-succeeds-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  21) [android-chromium] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-95db3-e-network-errors-then-Retry-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  22) [android-chromium] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-4593a--minute-then-timeout-screen-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  23) [android-chromium] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-b4518-a-third-at-most-three-slots-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  24) [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-3f7be-at-once-shows-limit-message-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  25) [android-chromium] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-bc87b-nreadable-JPG-name-the-file-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  26) [android-chromium] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-6f89a-uage-switch-survives-reload-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  27) [android-chromium] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-00824--beforeunload-while-sending-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  28) [android-chromium] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-android-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-android-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/mock-mock-API-PUBLIC-UPLOA-15bbf-rrer-no-referrer-robots-txt-android-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  28 failed
    [iphone-webkit] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles 
    [iphone-webkit] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice 
    [iphone-webkit] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable 
    [iphone-webkit] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired 
    [iphone-webkit] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended 
    [iphone-webkit] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds 
    [iphone-webkit] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry 
    [iphone-webkit] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen 
    [iphone-webkit] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots 
    [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message 
    [iphone-webkit] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file 
    [iphone-webkit] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload 
    [iphone-webkit] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending 
    [iphone-webkit] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt 
    [android-chromium] › e2e/look.spec.ts:17:3 › look parity vs POS ticket page › primary button and roomio-card match ticket page computed styles 
    [android-chromium] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice 
    [android-chromium] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable 
    [android-chromium] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired 
    [android-chromium] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended 
    [android-chromium] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds 
    [android-chromium] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry 
    [android-chromium] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen 
    [android-chromium] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots 
    [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message 
    [android-chromium] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file 
    [android-chromium] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload 
    [android-chromium] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending 
    [android-chromium] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt 
[exit code 1]

$ git ls-remote --heads origin
982a11148eabded7a4cf6b3cc52a71f23076589e	refs/heads/download-page
4fe994ad097de6a8d352bccc1d03fb39b53255db	refs/heads/download-page-ci
a6b43b206cc3e9e8558c3ff20411b8ff4d4ef73a	refs/heads/download-page-copy
b67790c5aa9b5d2c956309dd1afada07c301a7a3	refs/heads/download-page-fixtures
31e0422a46ec73e0ee2d29b402e7aa4cf84e4acd	refs/heads/download-page-look-dl
1d837ffb96b5ce8a150d196aa268b9a8680edde4	refs/heads/download-page-look-dl-e2e
1ee65ecc1cdb94d5d83779d66d74b8f5551c4226	refs/heads/download-page-look-dl-fonts
2374ce79815c16bd723d066927fc38aa96ae88a4	refs/heads/download-page-look-ul
35a6998976c9886c30142f15823211a70b2ebe79	refs/heads/download-page-look-ul-e2e
60aeb7de14d4dc63c58c180e9cc7d10143dba909	refs/heads/download-page-look-ul-fonts
e8651c8ffa5b867564bbe7e52c61ab5de2ad8e6e	refs/heads/download-page-media
ea57c3cc40dc3e68a719a01cfda97114846a4ed3	refs/heads/download-page-save
1af805a2433fb0964be33373d38d786c1e6531bb	refs/heads/main
[exit code 0]

$ gh run list --branch download-page --limit 3 || echo "gh not available"
completed	success	Merge branch 'download-page-look-ul-e2e' at 35a6998976c9886c30142f158…	checks	download-page	push	50488490988	10m48s	2026-12-19T12:39:58Z
completed	success	Merge branch 'download-page-look-ul' into download-page	checks	download-page	push	50485301639	10m27s	2026-12-19T12:06:35Z
completed	success	Add agent report for download-page fix round verification	checks	download-page	push	50484223285	10m15s	2026-12-19T11:55:05Z
[exit code 0]

$ git status --short
[exit code 0]
~~~

## What I changed

This verification round covers the roomio visual refresh on both customer phone pages at tested commit `982a11148eabded7a4cf6b3cc52a71f23076589e`.

- **Roomio styling:** Download and upload shells now share the POS ticket page roomio vocabulary (thick borders, offset shadows, tier-1 package card background on every `.roomio-card` surface). Layout CSS is copied/adapted from the ticket page rather than Tailwind.
- **Typography and taps:** Body and control font sizes stay at least as large as before; download e2e still compares against the upload page for minimum text and tap-target sizes on phone projects.
- **Self-hosted fonts:** Google Sans ships as subset WOFF2 under each app’s `static/fonts/` (400/500 on download, 400/700 on upload, including Vietnamese combining marks on upload) so phones do not hit Google Fonts.
- **Size budgets:** `npm run size` on download now enforces gzipped JS (8.01 KB in this run, limit 35 KB) and inline shell CSS (4.54 KB, limit 15 KB). Upload keeps documented baselines (~3.23 KB HTML, ~5.92 KB JS) with caps at 6 KB HTML and 6.21 KB JS.
- **Look e2e:** New `e2e/look.spec.ts` suites on both portals compare `getComputedStyle` of primary buttons and cards against a live POS ticket build (download starts ticket + upload servers via Playwright `webServer`; upload uses `ensurePosTicketServer`). Parity uses real ticket selectors and raw computed values, not screenshots.
- **Screenshots:** iPhone 15 WebKit full-page captures of mock download states (ready, full-view overlay, locked, payment sheet) and upload flow (start, two photos picked, sent) are in `agent-reports/2026-12-19-phone-pages-look/`:
  - `download-ready.png`, `download-full-view.png`, `download-locked.png`, `download-payment.png`
  - `upload-start.png`, `upload-two-photos.png`, `upload-sent.png`
- **Local command note:** In this agent environment the one-shot `npm run e2e` passes failed before Playwright browsers/system libraries were fully installed for WebKit (download: 19 iPhone WebKit failures) and Chromium headless shell was missing under upload’s Playwright cache (28 failures). `npm run check` for both apps exited 0. CI on `download-page` was green on the merges leading to this tip.
