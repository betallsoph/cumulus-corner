# Agent report: gateway with SvelteKit pages

Tested commit: bb48329eed9ae2f4fe724a4dfcf729f1f7ad8a1e
Machine: Linux 6.12.120+ x86_64, go1.22.2, Node v22.24.0

```text

$ cat /tmp/setup.log
gstreamer1.0-libav is already the newest version (1.24.1-1build1).
gstreamer1.0-plugins-bad is already the newest version (1.24.2-1ubuntu4).
gstreamer1.0-plugins-base is already the newest version (1.24.2-1ubuntu0.9).
gstreamer1.0-plugins-good is already the newest version (1.24.2-1ubuntu1.11).
libicu74 is already the newest version (74.2-1ubuntu3.3).
libatomic1 is already the newest version (14.2.0-4ubuntu2~24.04.2).
libcairo-gobject2 is already the newest version (1.18.0-3build1).
libenchant-2-2 is already the newest version (2.3.3-2build2).
libepoxy0 is already the newest version (1.5.10-1build1).
libevent-2.1-7t64 is already the newest version (2.1.12-stable-9ubuntu2.3).
libflite1 is already the newest version (2.2-6build3).
libgdk-pixbuf-2.0-0 is already the newest version (2.42.10+dfsg-3ubuntu3.4).
libgles2 is already the newest version (1.7.0-1build1).
libgstreamer-gl1.0-0 is already the newest version (1.24.2-1ubuntu0.9).
libgstreamer-plugins-bad1.0-0 is already the newest version (1.24.2-1ubuntu4).
libgstreamer-plugins-base1.0-0 is already the newest version (1.24.2-1ubuntu0.9).
libgstreamer1.0-0 is already the newest version (1.24.2-1ubuntu0.3).
libgtk-4-1 is already the newest version (4.14.5+ds-0ubuntu0.10).
libharfbuzz-icu0 is already the newest version (8.3.0-2ubuntu0.1).
libharfbuzz0b is already the newest version (8.3.0-2ubuntu0.1).
libhyphen0 is already the newest version (2.8.8-7build3).
libjpeg-turbo8 is already the newest version (2.1.5-2ubuntu2).
liblcms2-2 is already the newest version (2.14-2ubuntu0.1).
libmanette-0.2-0 is already the newest version (0.2.7-1build2).
libopus0 is already the newest version (1.4-1build1).
libpangocairo-1.0-0 is already the newest version (1.52.1+ds-1ubuntu0.24.04.1).
libpng16-16t64 is already the newest version (1.6.43-5ubuntu0.7).
libsecret-1-0 is already the newest version (0.21.4-1build3).
libvpx9 is already the newest version (1.14.0-1ubuntu2.3).
libwayland-client0 is already the newest version (1.22.0-2.1build1).
libwayland-egl1 is already the newest version (1.22.0-2.1build1).
libwayland-server0 is already the newest version (1.22.0-2.1build1).
libwebp7 is already the newest version (1.3.2-0.4build3).
libwebpdemux2 is already the newest version (1.3.2-0.4build3).
libwoff1 is already the newest version (1.0.2-2build1).
libxml2 is already the newest version (2.9.14+dfsg-1.3ubuntu3.10).
libxslt1.1 is already the newest version (1.1.39-0exp1ubuntu0.24.04.3).
libx264-164 is already the newest version (2:0.164.3108+git31e19f9-1).
libavif16 is already the newest version (1.0.4-1ubuntu3).
0 upgraded, 0 newly installed, 0 to remove and 126 not upgraded.
[exit code 0]

$ git ls-remote --heads origin
6d020a2b65ad142ae2ec2975ed24c5b99862fc6b	refs/heads/api-gateway
bb48329eed9ae2f4fe724a4dfcf729f1f7ad8a1e	refs/heads/gateway-svelte
88bee56a190767581297df21a27b5206f9da44ec	refs/heads/gateway-svelte-day
b33b459702eb0bc1121d140e8ee5ea63fd5b82c7	refs/heads/gateway-svelte-serve
113e89d8119a8e69d3d2a55ece1701db435b0dc1	refs/heads/main
[exit code 0]

$ cd api-gateway && gofmt -l . && go vet ./... && go test -race -count=1 ./...
go: downloading go1.27 (linux/amd64)
go: download go1.27 for linux/amd64: toolchain not available
[exit code 1]

$ cd api-gateway/e2e && for i in $(seq 10); do echo "--- e2e run $i"; npm run e2e || exit 1; done
--- e2e run 1

> e2e
> playwright test

Building ticket page...

> @cumulus-corner/pos-page@0.1.0 build
> vite build

vite v8.4.4 building ssr environment for production...
transforming...
✓ 180 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.75 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.C_FYm4r7.css   46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.20 kB │ gzip:  0.18 kB │ map:   0.30 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.27 kB │ gzip:  0.23 kB │ map:   0.43 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   1.35 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 1.90 kB │ gzip:  0.79 kB │ map:  31.20 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             40.94 kB │ gzip: 11.45 kB │ map: 126.73 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.23 kB │ gzip: 32.59 kB │ map: 244.17 kB

✓ built in 371ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 230 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.C_FYm4r7.css      46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/Di7leA-S.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DBFA25qn.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.C-Z7pRvR.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BAtElVtd.js         0.87 kB │ gzip:  0.54 kB
.svelte-kit/output/client/_app/immutable/chunks/C9qepgkI.js          0.98 kB │ gzip:  0.47 kB
.svelte-kit/output/client/_app/immutable/entry/app.9Er5HM8W.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DAUPGDmg.js          4.38 kB │ gzip:  1.96 kB
.svelte-kit/output/client/_app/immutable/chunks/BqxAQTQF.js         37.66 kB │ gzip: 13.97 kB
.svelte-kit/output/client/_app/immutable/chunks/_X1O7rtq.js         53.00 kB │ gzip: 20.48 kB
.svelte-kit/output/client/_app/immutable/nodes/2.D1103Aqo.js        82.50 kB │ gzip: 26.57 kB

✓ built in 335ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Building staff board...

> @cumulus-corner/staff-board@0.1.0 build
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json && vite build

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/staff-portal
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings
vite v8.4.4 building ssr environment for production...
transforming...
✓ 165 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.74 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.DajDqCOI.css   35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.20 kB │ gzip:  0.17 kB │ map:   0.35 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                44.49 kB │ gzip: 11.31 kB │ map:  88.21 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.47 kB │ map: 243.65 kB

✓ built in 332ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 206 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.DajDqCOI.css      35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/D9OK_gC_.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.ClliF-5_.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.DRHev1WH.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/nodes/2.C3NwIRHK.js        34.05 kB │ gzip: 11.78 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB

✓ built in 286ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Building Go binaries...
go: downloading go1.27 (linux/amd64)
go: download go1.27 for linux/amd64: toolchain not available
Error: Command failed: bash "/agent/repos/cumulus-corner/api-gateway/scripts/build-dist.sh"

   at global-setup.ts:12

  10 |
  11 | function run(cmd: string, cwd: string) {
> 12 |   execSync(cmd, { cwd, stdio: "inherit", env: process.env });
     |   ^
  13 | }
  14 |
  15 | function parseKeysAdd(out: string): { id: string; key: string; link: string } {
    at run (/agent/repos/cumulus-corner/api-gateway/e2e/global-setup.ts:12:3)
    at globalSetup (/agent/repos/cumulus-corner/api-gateway/e2e/global-setup.ts:24:3)

[exit code 1]

$ cd web/customer-portal/pos && npm run check && npm run e2e

> @cumulus-corner/pos-page@0.1.0 check
> npm run typecheck && npm run lint && npm run test && npm run build && npm run size


> @cumulus-corner/pos-page@0.1.0 typecheck
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/customer-portal/pos
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings

> @cumulus-corner/pos-page@0.1.0 lint
> eslint .


> @cumulus-corner/pos-page@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/customer-portal/pos


 Test Files  12 passed (12)
      Tests  78 passed (78)
   Start at  05:51:13
   Duration  1.48s (transform 357ms, setup 0ms, import 609ms, tests 1.35s, environment 3ms)


> @cumulus-corner/pos-page@0.1.0 build
> vite build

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
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.31 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.23 kB │ gzip: 32.59 kB │ map: 244.17 kB

✓ built in 350ms
Analysing routes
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
.svelte-kit/output/client/_app/immutable/entry/app.C0_OUzRg.js       1.22 kB │ gzip:  0.60 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DJcCsWJb.js          2.53 kB │ gzip:  0.94 kB
.svelte-kit/output/client/_app/immutable/chunks/DAUPGDmg.js          4.38 kB │ gzip:  1.96 kB
.svelte-kit/output/client/_app/immutable/chunks/CWFdqGeG.js          7.37 kB │ gzip:  2.99 kB
.svelte-kit/output/client/_app/immutable/chunks/BqxAQTQF.js         37.66 kB │ gzip: 13.97 kB
.svelte-kit/output/client/_app/immutable/chunks/_X1O7rtq.js         53.00 kB │ gzip: 20.48 kB
.svelte-kit/output/client/_app/immutable/nodes/2.Chbh8cqf.js        82.50 kB │ gzip: 26.25 kB

✓ built in 323ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done

> @cumulus-corner/pos-page@0.1.0 size
> node scripts/check-size.mjs


> @cumulus-corner/pos-page@0.1.0 build
> vite build

vite v8.4.4 building ssr environment for production...
transforming...
✓ 180 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.75 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.C_FYm4r7.css   46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_layout.ts.js                   0.20 kB │ gzip:  0.18 kB │ map:   0.30 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.27 kB │ gzip:  0.23 kB │ map:   0.43 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   1.35 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                 1.90 kB │ gzip:  0.79 kB │ map:  31.20 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             40.94 kB │ gzip: 11.45 kB │ map: 126.73 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          120.23 kB │ gzip: 32.59 kB │ map: 244.17 kB

✓ built in 371ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 230 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.C_FYm4r7.css      46.99 kB │ gzip:  8.81 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/Di7leA-S.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.DBFA25qn.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.C-Z7pRvR.js     0.52 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BAtElVtd.js         0.87 kB │ gzip:  0.54 kB
.svelte-kit/output/client/_app/immutable/chunks/C9qepgkI.js          0.98 kB │ gzip:  0.47 kB
.svelte-kit/output/client/_app/immutable/entry/app.9Er5HM8W.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DAUPGDmg.js          4.38 kB │ gzip:  1.96 kB
.svelte-kit/output/client/_app/immutable/chunks/BqxAQTQF.js         37.66 kB │ gzip: 13.97 kB
.svelte-kit/output/client/_app/immutable/chunks/_X1O7rtq.js         53.00 kB │ gzip: 20.48 kB
.svelte-kit/output/client/_app/immutable/nodes/2.D1103Aqo.js        82.50 kB │ gzip: 26.57 kB

✓ built in 372ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Initial bundle size (gzip, VITE_POS_API=/api/payment/pos): JS 63.8 KB, CSS 8.6 KB
  JS files: ./_app/immutable/entry/start.C-Z7pRvR.js, ./_app/immutable/entry/payload.DSmR2FwN.js, ./_app/immutable/chunks/R788qrqa.js, ./_app/immutable/chunks/BqxAQTQF.js, ./_app/immutable/chunks/_X1O7rtq.js, ./_app/immutable/chunks/DAUPGDmg.js, ./_app/immutable/entry/app.9Er5HM8W.js, ./_app/immutable/chunks/C9qepgkI.js, ./_app/immutable/nodes/0.BAtElVtd.js, ./_app/immutable/nodes/2.D1103Aqo.js
  CSS files: ./_app/immutable/assets/0.C_FYm4r7.css

> @cumulus-corner/pos-page@0.1.0 e2e
> playwright test


Running 124 tests using 1 worker

(node:5563) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓    1 [ipad-ngang] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return (1.7s)
  ✓    2 [ipad-ngang] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step (417ms)
  ✓    3 [ipad-ngang] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections (400ms)
  ✓    4 [ipad-ngang] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line (455ms)
  ✓    5 [ipad-ngang] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent (1.1s)
  ✓    6 [ipad-ngang] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package (366ms)
  ✓    7 [ipad-ngang] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return (1.9s)
  ✓    8 [ipad-ngang] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return (1.3s)
  ✓    9 [ipad-ngang] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done (423ms)
  ✓   10 [ipad-ngang] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle (1.2s)
  ✓   11 [ipad-ngang] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done (1.2s)
  ✓   12 [ipad-ngang] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment (1.2s)
  ✓   13 [ipad-ngang] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount (382ms)
  ✓   14 [ipad-ngang] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged (422ms)
  ✓   15 [ipad-ngang] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only (356ms)
  ✓   16 [ipad-ngang] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears (383ms)
  ✓   17 [ipad-ngang] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle (170ms)
  ✓   18 [ipad-ngang] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore (6.3s)
  ✓   19 [ipad-ngang] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done (418ms)
  ✓   20 [ipad-ngang] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 (202ms)
  ✓   21 [ipad-ngang] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled (406ms)
  ✓   22 [ipad-ngang] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C (151ms)
  ✓   23 [ipad-ngang] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id (453ms)
  ✓   24 [ipad-ngang] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle (564ms)
  ✓   25 [ipad-ngang] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen (389ms)
  ✓   26 [ipad-ngang] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) (190ms)
  ✓   27 [ipad-ngang] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (15.6s)
  ✓   28 [ipad-ngang] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (290ms)
  -   29 [ipad-ngang] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   30 [ipad-ngang] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✓   31 [ipad-ngang] › e2e/screenshots.spec.ts:21:3 › 28 — Report screenshots › every screen and substates, both languages (1.5m)
(node:5998) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -   32 [ipad-doc] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return
  -   33 [ipad-doc] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step
  -   34 [ipad-doc] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections
  -   35 [ipad-doc] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line
  -   36 [ipad-doc] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent
  -   37 [ipad-doc] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package
  -   38 [ipad-doc] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return
  -   39 [ipad-doc] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return
  -   40 [ipad-doc] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done
  -   41 [ipad-doc] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle
  -   42 [ipad-doc] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done
  -   43 [ipad-doc] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment
  -   44 [ipad-doc] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount
  -   45 [ipad-doc] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged
  -   46 [ipad-doc] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only
  -   47 [ipad-doc] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears
  -   48 [ipad-doc] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle
  -   49 [ipad-doc] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore
  -   50 [ipad-doc] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done
  -   51 [ipad-doc] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2
  -   52 [ipad-doc] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled
  -   53 [ipad-doc] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C
  -   54 [ipad-doc] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id
  -   55 [ipad-doc] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle
  -   56 [ipad-doc] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen
  -   57 [ipad-doc] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10)
  ✓   58 [ipad-doc] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (15.9s)
  ✓   59 [ipad-doc] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (283ms)
  -   60 [ipad-doc] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   61 [ipad-doc] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✓   62 [ipad-doc] › e2e/screenshots.spec.ts:21:3 › 28 — Report screenshots › every screen and substates, both languages (1.5m)
(node:6107) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   63 [ipad-ngang-webkit] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return (3.1s)
  ✓   64 [ipad-ngang-webkit] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step (1.0s)
  ✓   65 [ipad-ngang-webkit] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections (869ms)
  ✓   66 [ipad-ngang-webkit] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line (976ms)
  ✓   67 [ipad-ngang-webkit] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent (1.9s)
  ✓   68 [ipad-ngang-webkit] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package (859ms)
  ✓   69 [ipad-ngang-webkit] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return (2.1s)
  ✓   70 [ipad-ngang-webkit] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return (1.5s)
  ✓   71 [ipad-ngang-webkit] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done (1.0s)
  ✓   72 [ipad-ngang-webkit] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle (1.3s)
  ✓   73 [ipad-ngang-webkit] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done (1.3s)
  ✓   74 [ipad-ngang-webkit] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment (1.7s)
  ✓   75 [ipad-ngang-webkit] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount (925ms)
  ✓   76 [ipad-ngang-webkit] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged (983ms)
  ✓   77 [ipad-ngang-webkit] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only (901ms)
  ✓   78 [ipad-ngang-webkit] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears (927ms)
  ✓   79 [ipad-ngang-webkit] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle (315ms)
  ✓   80 [ipad-ngang-webkit] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore (6.5s)
  ✓   81 [ipad-ngang-webkit] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done (892ms)
  ✓   82 [ipad-ngang-webkit] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 (478ms)
  ✓   83 [ipad-ngang-webkit] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled (882ms)
  ✓   84 [ipad-ngang-webkit] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C (290ms)
  ✓   85 [ipad-ngang-webkit] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id (1.1s)
  ✓   86 [ipad-ngang-webkit] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle (1.2s)
  ✓   87 [ipad-ngang-webkit] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen (806ms)
  ✓   88 [ipad-ngang-webkit] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) (350ms)
  ✓   89 [ipad-ngang-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (21.3s)
  ✓   90 [ipad-ngang-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (591ms)
  -   91 [ipad-ngang-webkit] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   92 [ipad-ngang-webkit] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✓   93 [ipad-ngang-webkit] › e2e/screenshots.spec.ts:21:3 › 28 — Report screenshots › every screen and substates, both languages (1.7m)
(node:7664) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -   94 [ipad-doc-webkit] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return
  -   95 [ipad-doc-webkit] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step
  -   96 [ipad-doc-webkit] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections
  -   97 [ipad-doc-webkit] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line
  -   98 [ipad-doc-webkit] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent
  -   99 [ipad-doc-webkit] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package
  -  100 [ipad-doc-webkit] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return
  -  101 [ipad-doc-webkit] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return
  -  102 [ipad-doc-webkit] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done
  -  103 [ipad-doc-webkit] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle
  -  104 [ipad-doc-webkit] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done
  -  105 [ipad-doc-webkit] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment
  -  106 [ipad-doc-webkit] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount
  -  107 [ipad-doc-webkit] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged
  -  108 [ipad-doc-webkit] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only
  -  109 [ipad-doc-webkit] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears
  -  110 [ipad-doc-webkit] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle
  -  111 [ipad-doc-webkit] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore
  -  112 [ipad-doc-webkit] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done
  -  113 [ipad-doc-webkit] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2
  -  114 [ipad-doc-webkit] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled
  -  115 [ipad-doc-webkit] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C
  -  116 [ipad-doc-webkit] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id
  -  117 [ipad-doc-webkit] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle
  -  118 [ipad-doc-webkit] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen
  -  119 [ipad-doc-webkit] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10)
  ✓  120 [ipad-doc-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (22.4s)
  ✓  121 [ipad-doc-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (625ms)
  -  122 [ipad-doc-webkit] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -  123 [ipad-doc-webkit] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✓  124 [ipad-doc-webkit] › e2e/screenshots.spec.ts:21:3 › 28 — Report screenshots › every screen and substates, both languages (1.7m)

  60 skipped
  64 passed (8.7m)
[exit code 0]

$ cd web/staff-portal && npm run check && npm run e2e

> @cumulus-corner/staff-board@0.1.0 check
> npm run typecheck && npm run lint && npm run test && npm run build && npm run size


> @cumulus-corner/staff-board@0.1.0 typecheck
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/staff-portal
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings

> @cumulus-corner/staff-board@0.1.0 lint
> eslint .


> @cumulus-corner/staff-board@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/staff-portal


 Test Files  12 passed (12)
      Tests  76 passed (76)
   Start at  06:00:12
   Duration  1.53s (transform 778ms, setup 0ms, import 1.26s, tests 379ms, environment 361ms)


> @cumulus-corner/staff-board@0.1.0 build
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json && vite build

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/staff-portal
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings
vite v8.4.4 building ssr environment for production...
transforming...
✓ 168 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.89 kB │ gzip:  0.53 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.DajDqCOI.css   35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/chunks/config.js                              1.18 kB │ gzip:  0.58 kB │ map:   2.75 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/staff-mock.js                         35.03 kB │ gzip:  7.59 kB │ map:  65.72 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                45.47 kB │ gzip: 11.34 kB │ map:  89.08 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.47 kB │ map: 243.65 kB

✓ built in 352ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 209 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.77 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0.DajDqCOI.css      35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/chunks/ComuWovK.js          0.47 kB │ gzip:  0.30 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.Bf-hbv0y.js       1.22 kB │ gzip:  0.60 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.DRHev1WH.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/CKAyHiW9.js         20.32 kB │ gzip:  5.74 kB
.svelte-kit/output/client/_app/immutable/nodes/2.xrRtEaQy.js        32.92 kB │ gzip: 11.08 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB

✓ built in 281ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done

> @cumulus-corner/staff-board@0.1.0 size
> node scripts/check-size.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 165 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.74 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.DajDqCOI.css   35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.20 kB │ gzip:  0.17 kB │ map:   0.35 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                44.49 kB │ gzip: 11.31 kB │ map:  88.21 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.48 kB │ map: 243.65 kB

✓ built in 330ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 206 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.DajDqCOI.css      35.82 kB │ gzip:  7.07 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/D9OK_gC_.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.ClliF-5_.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.DRHev1WH.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/nodes/2.C3NwIRHK.js        34.05 kB │ gzip: 11.78 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB

✓ built in 280ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Initial bundle (gzip, VITE_STAFF_API=/api/payment/staff): JS 47.3 KB, CSS 6.9 KB

> @cumulus-corner/staff-board@0.1.0 e2e
> playwright test


Running 66 tests using 1 worker

(node:8452) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   1 [desk-2560] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (290ms)
  ✓   2 [desk-2560] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (232ms)
  ✓   3 [desk-2560] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (305ms)
  ✓   4 [desk-2560] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (245ms)
  ✓   5 [desk-2560] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (562ms)
  ✓   6 [desk-2560] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (356ms)
  ✓   7 [desk-2560] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (599ms)
  ✓   8 [desk-2560] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (333ms)
  ✓   9 [desk-2560] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (387ms)
  ✓  10 [desk-2560] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (684ms)
  ✓  11 [desk-2560] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (442ms)
  ✓  12 [desk-2560] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (338ms)
  ✓  13 [desk-2560] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (207ms)
  ✓  14 [desk-2560] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (251ms)
  ✓  15 [desk-2560] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (495ms)
  ✓  16 [desk-2560] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (115ms)
  ✓  17 [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (135ms)
  ✓  18 [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (252ms)
  ✓  19 [desk-2560] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1.7s)
  ✓  20 [desk-2560] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (194ms)
  ✓  21 [desk-2560] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (307ms)
  ✓  22 [desk-2560] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes (2.0s)
(node:8799) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  23 [desk-2048] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (297ms)
  ✓  24 [desk-2048] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (277ms)
  ✓  25 [desk-2048] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (349ms)
  ✓  26 [desk-2048] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (226ms)
  ✓  27 [desk-2048] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (591ms)
  ✓  28 [desk-2048] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (325ms)
  ✓  29 [desk-2048] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (550ms)
  ✓  30 [desk-2048] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (318ms)
  ✓  31 [desk-2048] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (365ms)
  ✓  32 [desk-2048] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (669ms)
  ✓  33 [desk-2048] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (352ms)
  ✓  34 [desk-2048] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (277ms)
  ✓  35 [desk-2048] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (166ms)
  ✓  36 [desk-2048] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (247ms)
  ✓  37 [desk-2048] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (484ms)
  ✓  38 [desk-2048] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (110ms)
  ✓  39 [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (164ms)
  ✓  40 [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (269ms)
  ✓  41 [desk-2048] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1.7s)
  ✓  42 [desk-2048] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (205ms)
  ✓  43 [desk-2048] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (275ms)
  ✓  44 [desk-2048] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes (1.5s)
(node:9138) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  45 [desk-1920] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (290ms)
  ✓  46 [desk-1920] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (230ms)
  ✓  47 [desk-1920] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (295ms)
  ✓  48 [desk-1920] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (230ms)
  ✓  49 [desk-1920] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (527ms)
  ✓  50 [desk-1920] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (308ms)
  ✓  51 [desk-1920] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (546ms)
  ✓  52 [desk-1920] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (301ms)
  ✓  53 [desk-1920] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (355ms)
  ✓  54 [desk-1920] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (620ms)
  ✓  55 [desk-1920] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (333ms)
  ✓  56 [desk-1920] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (281ms)
  ✓  57 [desk-1920] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (189ms)
  ✓  58 [desk-1920] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (238ms)
  ✓  59 [desk-1920] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (426ms)
  ✓  60 [desk-1920] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (119ms)
  ✓  61 [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (137ms)
  ✓  62 [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (274ms)
  ✓  63 [desk-1920] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1.6s)
  ✓  64 [desk-1920] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (200ms)
  ✓  65 [desk-1920] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (299ms)
  -  66 [desk-1920] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes

  1 skipped
  65 passed (37.6s)
[exit code 0]

$ cd web/customer-portal/upload && npm run check && npm run e2e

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
   Start at  06:01:07
   Duration  234ms (transform 32ms, setup 0ms, import 113ms, tests 16ms, environment 0ms)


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
.svelte-kit/output/server/chunks/instance.js                          119.91 kB │ gzip: 32.48 kB │ map: 243.96 kB
.svelte-kit/output/server/chunks/internal.js                          151.42 kB │ gzip: 38.61 kB │ map: 327.76 kB

✓ built in 190ms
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

✓ built in 129ms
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

✓ built in 33ms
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

> @cumulus-corner/upload-page@0.1.0 e2e
> playwright test && playwright test -c playwright.fake.config.ts


Running 26 tests using 1 worker

(node:9825) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓   1 [iphone-webkit] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (1.1s)
  ✓   2 [iphone-webkit] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (990ms)
  ✓   3 [iphone-webkit] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (985ms)
  ✓   4 [iphone-webkit] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (978ms)
  ✓   5 [iphone-webkit] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (4.5s)
  ✓   6 [iphone-webkit] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (6.0s)
  ✓   7 [iphone-webkit] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (1.0s)
  ✓   8 [iphone-webkit] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (1.1s)
  ✓   9 [iphone-webkit] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (1.0s)
  ✓  10 [iphone-webkit] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (1.1s)
  ✓  11 [iphone-webkit] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (1.9s)
  ✓  12 [iphone-webkit] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (1.2s)
  ✓  13 [iphone-webkit] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (987ms)
(node:10515) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  14 [android-chromium] › e2e/mock.spec.ts:15:3 › mock API (PUBLIC_UPLOAD_API unset) › demo: booth label, countdown, mock notice (935ms)
  ✓  15 [android-chromium] › e2e/mock.spec.ts:24:3 › mock API (PUBLIC_UPLOAD_API unset) › invalid: QR not usable (888ms)
  ✓  16 [android-chromium] › e2e/mock.spec.ts:30:3 › mock API (PUBLIC_UPLOAD_API unset) › expired: session code expired (864ms)
  ✓  17 [android-chromium] › e2e/mock.spec.ts:36:3 › mock API (PUBLIC_UPLOAD_API unset) › closed: photo session ended (868ms)
  ✓  18 [android-chromium] › e2e/mock.spec.ts:42:3 › mock API (PUBLIC_UPLOAD_API unset) › flaky: first upload fails then succeeds (4.3s)
  ✓  19 [android-chromium] › e2e/mock.spec.ts:51:3 › mock API (PUBLIC_UPLOAD_API unset) › offline: network errors then Retry (5.8s)
  ✓  20 [android-chromium] › e2e/mock.spec.ts:61:3 › mock API (PUBLIC_UPLOAD_API unset) › soon: urgent under one minute, then timeout screen (912ms)
  ✓  21 [android-chromium] › e2e/mock.spec.ts:71:3 › mock API (PUBLIC_UPLOAD_API unset) › pick two photos then a third; at most three slots (931ms)
  ✓  22 [android-chromium] › e2e/mock.spec.ts:81:3 › mock API (PUBLIC_UPLOAD_API unset) › more than three at once shows limit message (927ms)
  ✓  23 [android-chromium] › e2e/mock.spec.ts:89:3 › mock API (PUBLIC_UPLOAD_API unset) › non-image and unreadable JPG name the file (899ms)
  ✓  24 [android-chromium] › e2e/mock.spec.ts:99:3 › mock API (PUBLIC_UPLOAD_API unset) › English device language, switch, survives reload (1.7s)
  ✓  25 [android-chromium] › e2e/mock.spec.ts:114:3 › mock API (PUBLIC_UPLOAD_API unset) › beforeunload while sending (957ms)
  ✓  26 [android-chromium] › e2e/mock.spec.ts:128:3 › mock API (PUBLIC_UPLOAD_API unset) › robots noindex, referrer no-referrer, robots.txt (895ms)

  26 passed (48.7s)

Running 8 tests using 1 worker

(node:10836) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 [iphone-webkit] › e2e/fake-api.spec.ts:117:3 › fake PUBLIC_UPLOAD_API with routed backend › 404 invalid session (286ms)
  ✓  2 [iphone-webkit] › e2e/fake-api.spec.ts:124:3 › fake PUBLIC_UPLOAD_API with routed backend › 410 expired and closed screens (278ms)
  ✓  3 [iphone-webkit] › e2e/fake-api.spec.ts:134:3 › fake PUBLIC_UPLOAD_API with routed backend › 413 on create shows send error; 429 shows too-many message (669ms)
  ✓  4 [iphone-webkit] › e2e/fake-api.spec.ts:150:3 › fake PUBLIC_UPLOAD_API with routed backend › PUT body JPEG 3840px orient6 without EXIF; PUT fails three times then Retry (4.1s)
(node:11073) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  5 [android-chromium] › e2e/fake-api.spec.ts:117:3 › fake PUBLIC_UPLOAD_API with routed backend › 404 invalid session (160ms)
  ✓  6 [android-chromium] › e2e/fake-api.spec.ts:124:3 › fake PUBLIC_UPLOAD_API with routed backend › 410 expired and closed screens (135ms)
  ✓  7 [android-chromium] › e2e/fake-api.spec.ts:134:3 › fake PUBLIC_UPLOAD_API with routed backend › 413 on create shows send error; 429 shows too-many message (402ms)
  ✓  8 [android-chromium] › e2e/fake-api.spec.ts:150:3 › fake PUBLIC_UPLOAD_API with routed backend › PUT body JPEG 3840px orient6 without EXIF; PUT fails three times then Retry (3.6s)

  8 passed (14.6s)
[exit code 0]
```

## What I changed

- Merge: branch gateway-svelte was cut from origin/main 113e89d8119a8e69d3d2a55ece1701db435b0dc1 and merged origin/api-gateway 6d020a2b65ad142ae2ec2975ed24c5b99862fc6b. Merge commit eeca2d565818e9fbfb858ea448dfc522dc7cc206. web/ kept from main (SvelteKit). api-gateway/ kept from api-gateway. shared-contracts kept both sides: gateway.md, gateway.en.md, staff.en.md and the other api-gateway contracts, plus main's staff.schema.json. No React file was brought back.
- Item 1: b33b459702eb0bc1121d140e8ee5ea63fd5b82c7 changes api-gateway/scripts/build-dist.sh to copy SvelteKit build/ instead of dist/, and moves consumeDeviceKeyFromLocation into hooks.client.ts on the ticket page and the staff board so ?key= is stored and removed from the address bar. Relative asset paths were already set with paths.relative. Merged to gateway-svelte as 2b66900de8ba27997f43c1ac9c7bb26c6e8048f7.
- Item 2: 88bee56a190767581297df21a27b5206f9da44ec fixes TestStaffOrdersDayFilter to pin the clock at 2025-06-15 18:00 UTC, assert the Asia/Ho_Chi_Minh shop day and the UTC day, and adds import _ "time/tzdata" in fakepay. Merged to gateway-svelte as bb48329eed9ae2f4fe724a4dfcf729f1f7ad8a1e.
- Item 3: deleted remote branches svelte, svelte-pos, svelte-staff, svelte-upload, and staff-board after checking their content is in main or gateway-svelte. api-gateway was kept. The ls-remote output is in the raw block.
- Tested commit before this report: bb48329eed9ae2f4fe724a4dfcf729f1f7ad8a1e.
