# Staff board part 2

Tested commit: 6774f391f1a07cd6aae91f7e55d800e94205c8c2

~~~text

$ go version; node --version
go version go1.22.2 linux/amd64
v22.24.0
[exit code 0]

$ cd api-gateway && gofmt -l . && go vet ./... && go test -race -count=1 ./...
go: downloading github.com/santhosh-tekuri/jsonschema/v6 v6.0.3
go: downloading golang.org/x/text v0.14.0
?   	github.com/betallsoph/cumulus-corner/api-gateway/cmd/cumulus-gateway	[no test files]
?   	github.com/betallsoph/cumulus-corner/api-gateway/cmd/fake-booth	[no test files]
?   	github.com/betallsoph/cumulus-corner/api-gateway/cmd/fake-payment	[no test files]
ok  	github.com/betallsoph/cumulus-corner/api-gateway/devtools/fakepay	3.275s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog	1.012s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/config	1.011s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/devices	3.415s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/gateway	4.737s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/health	1.017s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/limit	1.315s
[exit code 0]

$ cd web/staff-portal && npm ci && npm run check
npm warn deprecated whatwg-encoding@3.1.1: Use @exodus/bytes instead for a more spec-conformant and faster implementation
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

added 258 packages, and audited 259 packages in 4s

78 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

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


 Test Files  15 passed (15)
      Tests  82 passed (82)
   Start at  08:47:38
   Duration  2.01s (transform 1.20s, setup 0ms, import 1.93s, tests 548ms, environment 479ms)


> @cumulus-corner/staff-board@0.1.0 build
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json && vite build

Loading svelte-check in workspace: /agent/repos/cumulus-corner/web/staff-portal
Getting Svelte diagnostics...

svelte-check found 0 errors and 0 warnings
vite v8.4.4 building ssr environment for production...
transforming...
✓ 179 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.89 kB │ gzip:  0.53 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.CLBhm9IJ.css   37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/chunks/addons.js                              1.61 kB │ gzip:  0.80 kB │ map:   3.04 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/chunks/staff-mock.js                         45.16 kB │ gzip:  9.90 kB │ map:  86.58 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                66.22 kB │ gzip: 15.13 kB │ map: 131.09 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.47 kB │ map: 243.65 kB

✓ built in 441ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 220 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.77 kB │ gzip:  0.67 kB
.svelte-kit/output/client/_app/immutable/assets/0.CLBhm9IJ.css      37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/CQMNaMd-.js          0.68 kB │ gzip:  0.45 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.BygejZNK.js       1.22 kB │ gzip:  0.60 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BGJpI5pc.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/gKEQUTMN.js         26.11 kB │ gzip:  7.46 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB
.svelte-kit/output/client/_app/immutable/nodes/2.Ck5iSHel.js        50.11 kB │ gzip: 15.48 kB

✓ built in 357ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done

> @cumulus-corner/staff-board@0.1.0 size
> node scripts/check-size.mjs

vite v8.4.4 building ssr environment for production...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.74 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.CLBhm9IJ.css   37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.20 kB │ gzip:  0.17 kB │ map:   0.35 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                65.39 kB │ gzip: 15.15 kB │ map: 130.10 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.47 kB │ map: 243.65 kB

✓ built in 458ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 216 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.CLBhm9IJ.css      37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/D9OK_gC_.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.CEq50JmD.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BGJpI5pc.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB
.svelte-kit/output/client/_app/immutable/nodes/2.BxD9lGdK.js        52.05 kB │ gzip: 16.21 kB

✓ built in 404ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Initial bundle (gzip, VITE_STAFF_API=/api/payment/staff): JS 51.6 KB, CSS 7.2 KB
[exit code 0]

$ cd web/staff-portal && npm run e2e

> @cumulus-corner/staff-board@0.1.0 e2e
> playwright test


Running 78 tests using 1 worker

(node:11558) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   1 [desk-2560] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock (1ms)
(node:11570) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   2 [desk-2560] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:11582) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   3 [desk-2560] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action (1ms)
(node:11594) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   4 [desk-2560] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash (3ms)
(node:11606) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   5 [desk-2560] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount (2ms)
(node:11618) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   6 [desk-2560] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note (2ms)
(node:11630) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   7 [desk-2560] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled (2ms)
(node:11642) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   8 [desk-2560] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history (2ms)
(node:11654) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   9 [desk-2560] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order (3ms)
(node:11666) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  10 [desk-2560] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows (3ms)
(node:11678) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  11 [desk-2560] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle (2ms)
(node:11690) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  12 [desk-2560] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only (1ms)
(node:11702) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  13 [desk-2560] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line (2ms)
(node:11714) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  14 [desk-2560] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order (2ms)
(node:11726) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  15 [desk-2560] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions (2ms)
(node:11738) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  16 [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board (2ms)
(node:11750) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  17 [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line (1ms)
(node:11762) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  18 [desk-2560] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts (2ms)
(node:11774) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  19 [desk-2560] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px (2ms)
(node:11786) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  20 [desk-2560] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check (1ms)
(node:11798) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  21 [desk-2560] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed (2ms)
(node:11810) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  22 [desk-2560] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes (1ms)
(node:11822) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  23 [desk-2560] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched (2ms)
(node:11834) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  24 [desk-2560] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call (2ms)
(node:11846) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  25 [desk-2560] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close (1ms)
(node:11858) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  26 [desk-2560] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner (1ms)
(node:11870) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  27 [desk-2048] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock (3ms)
(node:11882) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  28 [desk-2048] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:11894) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  29 [desk-2048] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action (2ms)
(node:11906) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  30 [desk-2048] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash (1ms)
(node:11918) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  31 [desk-2048] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount (2ms)
(node:11930) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  32 [desk-2048] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note (2ms)
(node:11942) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  33 [desk-2048] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled (2ms)
(node:11954) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  34 [desk-2048] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history (1ms)
(node:11966) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  35 [desk-2048] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order (2ms)
(node:11978) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  36 [desk-2048] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows (1ms)
(node:11990) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  37 [desk-2048] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle (2ms)
(node:12002) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  38 [desk-2048] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only (2ms)
(node:12014) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  39 [desk-2048] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line (2ms)
(node:12026) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  40 [desk-2048] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order (3ms)
(node:12046) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  41 [desk-2048] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions (2ms)
(node:12065) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  42 [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board (2ms)
(node:12077) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  43 [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line (2ms)
(node:12089) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  44 [desk-2048] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts (3ms)
(node:12101) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  45 [desk-2048] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px (2ms)
(node:12113) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  46 [desk-2048] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check (2ms)
(node:12149) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  47 [desk-2048] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed (2ms)
(node:12161) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  48 [desk-2048] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes (2ms)
(node:12173) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  49 [desk-2048] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched (2ms)
(node:12185) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  50 [desk-2048] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call (2ms)
(node:12197) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  51 [desk-2048] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close (2ms)
(node:12231) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  52 [desk-2048] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner (3ms)
(node:12243) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  53 [desk-1920] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock (1ms)
(node:12255) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  54 [desk-1920] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:12267) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  55 [desk-1920] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action (2ms)
(node:12279) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  56 [desk-1920] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash (2ms)
(node:12291) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  57 [desk-1920] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount (2ms)
(node:12303) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  58 [desk-1920] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note (1ms)
(node:12315) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  59 [desk-1920] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled (1ms)
(node:12327) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  60 [desk-1920] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history (1ms)
(node:12339) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  61 [desk-1920] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order (2ms)
(node:12351) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  62 [desk-1920] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows (1ms)
(node:12363) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  63 [desk-1920] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle (1ms)
(node:12375) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  64 [desk-1920] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only (2ms)
(node:12402) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  65 [desk-1920] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line (2ms)
(node:12414) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  66 [desk-1920] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order (2ms)
(node:12426) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  67 [desk-1920] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions (1ms)
(node:12438) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  68 [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board (1ms)
(node:12450) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  69 [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line (2ms)
(node:12462) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  70 [desk-1920] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts (2ms)
(node:12474) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  71 [desk-1920] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px (2ms)
(node:12486) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  72 [desk-1920] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check (2ms)
(node:12498) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  73 [desk-1920] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed (1ms)
(node:12510) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  74 [desk-1920] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes (2ms)
(node:12522) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  75 [desk-1920] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched (1ms)
(node:12534) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  76 [desk-1920] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call (2ms)
(node:12546) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  77 [desk-1920] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close (3ms)
(node:12558) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  78 [desk-1920] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner (2ms)


  1) [desk-2560] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [desk-2560] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  3) [desk-2560] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  4) [desk-2560] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  5) [desk-2560] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  6) [desk-2560] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  7) [desk-2560] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  8) [desk-2560] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  9) [desk-2560] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  10) [desk-2560] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  11) [desk-2560] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  12) [desk-2560] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  13) [desk-2560] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  14) [desk-2560] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ───

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  15) [desk-2560] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  16) [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-16-unauthorized-covers-board-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-16-unauthorized-covers-board-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-16-unauthorized-covers-board-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  17) [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  18) [desk-2560] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ──────────────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-18-keyboard-shortcuts-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-18-keyboard-shortcuts-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-18-keyboard-shortcuts-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  19) [desk-2560] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  20) [desk-2560] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  21) [desk-2560] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  22) [desk-2560] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ──

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  23) [desk-2560] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  24) [desk-2560] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  25) [desk-2560] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  26) [desk-2560] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2560/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2560/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2560/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  27) [desk-2048] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  28) [desk-2048] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  29) [desk-2048] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  30) [desk-2048] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  31) [desk-2048] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  32) [desk-2048] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ──────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  33) [desk-2048] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  34) [desk-2048] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  35) [desk-2048] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  36) [desk-2048] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  37) [desk-2048] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  38) [desk-2048] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  39) [desk-2048] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  40) [desk-2048] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ───

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  41) [desk-2048] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  42) [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-16-unauthorized-covers-board-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-16-unauthorized-covers-board-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-16-unauthorized-covers-board-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  43) [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  44) [desk-2048] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ──────────────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-18-keyboard-shortcuts-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-18-keyboard-shortcuts-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-18-keyboard-shortcuts-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  45) [desk-2048] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-19-layout-body-at-least-16px-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  46) [desk-2048] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  47) [desk-2048] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  48) [desk-2048] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ──

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  49) [desk-2048] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  50) [desk-2048] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  51) [desk-2048] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-small-difference-on-close-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  52) [desk-2048] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2048/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2048/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-2048/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  53) [desk-1920] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-1-demo-l-a5d44-e-columns-and-ticking-clock-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  54) [desk-1920] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-2-rush-n-35610-hout-page-horizontal-scroll-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  55) [desk-1920] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-3-confir-f5b32-ver-and-clears-needs-action-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  56) [desk-1920] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-4-confli-29b54-ict-message-on-confirm-cash-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  57) [desk-1920] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-5-issue--d37ee-te-on-late-and-wrong-amount-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  58) [desk-1920] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ──────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-6-resolve-duplicate-with-note-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  59) [desk-1920] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-7-cancel-requires-note-and-sets-cancelled-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  60) [desk-1920] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-8-reveal-4525e-andover-and-records-history-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  61) [desk-1920] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-9-manual-a94e9-ce-and-creates-manual-order-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  62) [desk-1920] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-10-status-filter-counts-match-visible-rows-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  63) [desk-1920] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-11-ipad-offline-and-reset-to-idle-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  64) [desk-1920] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-12-two-ipads-reset-affects-one-device-only-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  65) [desk-1920] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-13-bank-off-shows-red-bank-line-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  66) [desk-1920] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ───

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-14-stream-down-polls-new-panel-order-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  67) [desk-1920] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-15-hub-down-blocks-then-recovers-actions-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  68) [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-16-unauthorized-covers-board-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-16-unauthorized-covers-board-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-16-unauthorized-covers-board-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  69) [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ──────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-17-zalo-fail-row-shows-error-line-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  70) [desk-1920] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ──────────────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-18-keyboard-shortcuts-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-18-keyboard-shortcuts-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-18-keyboard-shortcuts-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  71) [desk-1920] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ───────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-19-layout-body-at-least-16px-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-19-layout-body-at-least-16px-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-19-layout-body-at-least-16px-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  72) [desk-1920] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-20-visible-strings-from-copy-spot-check-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  73) [desk-1920] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Staff-board-21-no-PIN-in-storage-after-handover-closed-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  74) [desk-1920] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ──

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/board-Screenshots-22-scenario-screenshots-at-desk-sizes-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  75) [desk-1920] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-o-1ea94-ct-cash-addon-close-matched-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  76) [desk-1920] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-n-63259-message-without-server-call-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  77) [desk-1920] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ────────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-small-difference-on-close-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-small-difference-on-close-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-small-difference-on-close-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  78) [desk-1920] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-1920/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-1920/trace.zip
    Usage:

        npx playwright show-trace test-results/part2-Staff-board-part-2-r-3119f-difference-shows-red-banner-desk-1920/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  78 failed
    [desk-2560] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-2560] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-2560] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-2560] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-2560] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-2560] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-2560] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-2560] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-2560] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-2560] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 
    [desk-2560] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-2560] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-2560] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-2560] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-2560] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-2560] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-2560] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-2560] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-2560] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-2560] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ────
    [desk-2560] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 
    [desk-2560] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 
    [desk-2560] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ──────────
    [desk-2560] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 
    [desk-2048] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-2048] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-2048] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-2048] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-2048] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-2048] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-2048] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-2048] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-2048] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-2048] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 
    [desk-2048] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-2048] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-2048] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-2048] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-2048] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-2048] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-2048] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-2048] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-2048] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-2048] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ────
    [desk-2048] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 
    [desk-2048] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 
    [desk-2048] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ──────────
    [desk-2048] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 
    [desk-1920] › e2e/board.spec.ts:17:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-1920] › e2e/board.spec.ts:35:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-1920] › e2e/board.spec.ts:63:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-1920] › e2e/board.spec.ts:79:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-1920] › e2e/board.spec.ts:92:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-1920] › e2e/board.spec.ts:124:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-1920] › e2e/board.spec.ts:139:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-1920] › e2e/board.spec.ts:176:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-1920] › e2e/board.spec.ts:187:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-1920] › e2e/board.spec.ts:203:3 › Staff board › 10 status filter counts match visible rows 
    [desk-1920] › e2e/board.spec.ts:218:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-1920] › e2e/board.spec.ts:239:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-1920] › e2e/board.spec.ts:254:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-1920] › e2e/board.spec.ts:260:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-1920] › e2e/board.spec.ts:269:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-1920] › e2e/board.spec.ts:305:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-1920] › e2e/board.spec.ts:325:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-1920] › e2e/board.spec.ts:384:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-1920] › e2e/board.spec.ts:405:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-1920] › e2e/board.spec.ts:418:3 › Screenshots › 22 scenario screenshots at desk sizes ────
    [desk-1920] › e2e/part2.spec.ts:12:3 › Staff board part 2 › open shift, collect cash, addon, close matched 
    [desk-1920] › e2e/part2.spec.ts:46:3 › Staff board part 2 › no shift shows cash message without server call 
    [desk-1920] › e2e/part2.spec.ts:52:3 › Staff board part 2 › small difference on close ──────────
    [desk-1920] › e2e/part2.spec.ts:71:3 › Staff board part 2 › reported difference shows red banner 
[exit code 1]

$ cd web/customer-portal/pos && npm ci
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

> @cumulus-corner/pos-page@0.1.0 prepare
> svelte-kit sync || true


added 239 packages, and audited 240 packages in 13s

75 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
[exit code 0]

$ cd api-gateway/e2e && npm ci && npm run e2e

added 3 packages, and audited 4 packages in 423ms

found 0 vulnerabilities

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

✓ built in 415ms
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
.svelte-kit/output/client/_app/immutable/entry/app.BVuINuBt.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/chunks/DAUPGDmg.js          4.38 kB │ gzip:  1.96 kB
.svelte-kit/output/client/_app/immutable/chunks/BqxAQTQF.js         37.66 kB │ gzip: 13.97 kB
.svelte-kit/output/client/_app/immutable/chunks/_X1O7rtq.js         53.00 kB │ gzip: 20.48 kB
.svelte-kit/output/client/_app/immutable/nodes/2.9lXK66S_.js        82.50 kB │ gzip: 26.57 kB

✓ built in 394ms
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
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/server/.vite/manifest.json                           2.74 kB │ gzip:  0.51 kB
.svelte-kit/output/server/_app/immutable/assets/_layout.CLBhm9IJ.css   37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/server/chunks/index-server.js                        0.03 kB │ gzip:  0.05 kB
.svelte-kit/output/server/entries/pages/_page.ts.js                     0.12 kB │ gzip:  0.12 kB │ map:   0.21 kB
.svelte-kit/output/server/chunks/prod-stub.js                           0.20 kB │ gzip:  0.17 kB │ map:   0.35 kB
.svelte-kit/output/server/env.js                                        0.29 kB │ gzip:  0.18 kB │ map:   0.57 kB
.svelte-kit/output/server/entries/pages/_layout.svelte.js               0.34 kB │ gzip:  0.23 kB │ map:   5.38 kB
.svelte-kit/output/server/entries/fallbacks/error.svelte.js             1.02 kB │ gzip:  0.41 kB │ map:   2.58 kB
.svelte-kit/output/server/index.js                                      2.24 kB │ gzip:  0.89 kB │ map:   3.32 kB
.svelte-kit/output/server/chunks/server.js                             42.25 kB │ gzip: 11.81 kB │ map: 127.27 kB
.svelte-kit/output/server/remote-entry.js                              54.80 kB │ gzip: 12.00 kB │ map:  91.52 kB
.svelte-kit/output/server/entries/pages/_page.svelte.js                65.39 kB │ gzip: 15.15 kB │ map: 130.10 kB
.svelte-kit/output/server/chunks/internal.js                          109.87 kB │ gzip: 28.30 kB │ map: 237.12 kB
.svelte-kit/output/server/chunks/instance.js                          119.77 kB │ gzip: 32.47 kB │ map: 243.65 kB

✓ built in 459ms
Analysing routes
Building app
vite v8.4.4 building client environment for production...
transforming...
✓ 216 modules transformed.
rendering chunks...
computing gzip size...
.svelte-kit/output/client/_app/version.json                          0.02 kB │ gzip:  0.04 kB
.svelte-kit/output/client/.vite/manifest.json                        3.61 kB │ gzip:  0.64 kB
.svelte-kit/output/client/_app/immutable/assets/0.CLBhm9IJ.css      37.18 kB │ gzip:  7.38 kB
.svelte-kit/output/client/_app/immutable/entry/payload.DSmR2FwN.js   0.06 kB │ gzip:  0.07 kB
.svelte-kit/output/client/_app/immutable/chunks/D9OK_gC_.js          0.10 kB │ gzip:  0.11 kB
.svelte-kit/output/client/_app/immutable/nodes/1.wgyOEpi6.js         0.32 kB │ gzip:  0.24 kB
.svelte-kit/output/client/_app/immutable/entry/start.CHcUFh-3.js     0.52 kB │ gzip:  0.31 kB
.svelte-kit/output/client/_app/immutable/chunks/DYzFRMkN.js          0.74 kB │ gzip:  0.41 kB
.svelte-kit/output/client/_app/immutable/entry/app.CEq50JmD.js       1.19 kB │ gzip:  0.59 kB
.svelte-kit/output/client/_app/immutable/chunks/Beqi9dRN.js          1.32 kB │ gzip:  0.65 kB
.svelte-kit/output/client/_app/immutable/chunks/R788qrqa.js          1.71 kB │ gzip:  0.88 kB
.svelte-kit/output/client/_app/immutable/nodes/0.BGJpI5pc.js         2.46 kB │ gzip:  1.01 kB
.svelte-kit/output/client/_app/immutable/chunks/lNujXlbY.js          4.38 kB │ gzip:  1.97 kB
.svelte-kit/output/client/_app/immutable/chunks/BD0-hK5I.js         37.65 kB │ gzip: 13.98 kB
.svelte-kit/output/client/_app/immutable/chunks/DnM-S9vW.js         45.93 kB │ gzip: 17.83 kB
.svelte-kit/output/client/_app/immutable/nodes/2.BxD9lGdK.js        52.05 kB │ gzip: 16.21 kB

✓ built in 444ms
Prerendering

Run npm run preview to preview your production build locally.

> Using @sveltejs/adapter-static
Wrote site to "build"
✔ done
Building Go binaries...
Dist ready under /agent/repos/cumulus-corner/api-gateway/dist

Running 3 tests using 1 worker

(node:13025) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 [gateway-flow] › flow.spec.ts:94:3 › Gateway end-to-end › device keys cannot call the wrong API prefix (26ms)
  ✘  2 [gateway-flow] › flow.spec.ts:101:3 › Gateway end-to-end › shift, booth add-on, cash ticket, and reconciliation alert (1ms)
(node:13037) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  3 [gateway-flow] › flow.spec.ts:175:3 › Gateway end-to-end › ticket page, staff board, device keys and flows (2ms)


  1) [gateway-flow] › flow.spec.ts:101:3 › Gateway end-to-end › shift, booth add-on, cash ticket, and reconciliation alert 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flow-Gateway-end-to-end-sh-4e318-et-and-reconciliation-alert-gateway-flow/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flow-Gateway-end-to-end-sh-4e318-et-and-reconciliation-alert-gateway-flow/trace.zip
    Usage:

        npx playwright show-trace test-results/flow-Gateway-end-to-end-sh-4e318-et-and-reconciliation-alert-gateway-flow/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [gateway-flow] › flow.spec.ts:175:3 › Gateway end-to-end › ticket page, staff board, device keys and flows 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flow-Gateway-end-to-end-ti-11c87-board-device-keys-and-flows-gateway-flow/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flow-Gateway-end-to-end-ti-11c87-board-device-keys-and-flows-gateway-flow/trace.zip
    Usage:

        npx playwright show-trace test-results/flow-Gateway-end-to-end-ti-11c87-board-device-keys-and-flows-gateway-flow/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2 failed
    [gateway-flow] › flow.spec.ts:101:3 › Gateway end-to-end › shift, booth add-on, cash ticket, and reconciliation alert 
    [gateway-flow] › flow.spec.ts:175:3 › Gateway end-to-end › ticket page, staff board, device keys and flows 
  1 passed (17.2s)
[exit code 1]

$ git ls-remote --heads origin
a7b5feee9a4ea9510405e49ad4cfddf59a9dffea	refs/heads/gateway-e2e-url
05d4e16dd203edb107351988dae406ef30558946	refs/heads/main
6774f391f1a07cd6aae91f7e55d800e94205c8c2	refs/heads/staff-board-part2
ef1aaaa2740bdcca79cdaf29ef9ba6c273308827	refs/heads/staff-board-part2-contract
b3f2893f905626655067036020bc0927ee8f8e18	refs/heads/staff-board-part2-e2e
2324e0f05a5a90eb7e448750061bca433982ab2e	refs/heads/staff-board-part2-fakepay
d143df860a94709bcf6edf531c16dbc26b2f8489	refs/heads/staff-board-part2-gateway
6774f391f1a07cd6aae91f7e55d800e94205c8c2	refs/heads/staff-board-part2-readme
2d708ab2966de87bf6c1e55f8f8f4a7447c1f0a8	refs/heads/staff-board-part2-ui
[exit code 0]

$ gh run list --branch staff-board-part2 --limit 3
completed	success	Align staff-portal README pair after review	checks	staff-board-part2	push	50602510011	10m17s	2026-12-20T08:34:14Z
[exit code 0]

$ git status --short
?? agent-reports/
[exit code 0]
~~~

## What I changed

Staff board part 2 adds shift open/close and cash reconciliation (opening count, cash collected during the shift, expected vs counted, small vs reported difference with alerts), booth add-on orders on the needs-action column, shared contracts and OpenAPI for staff shift/add-on and booth catalog routes, fake payment server shift and add-on logic plus a `fake-booth` CLI, API gateway routing and device-kind checks for booth vs staff keys, staff-portal UI (top-bar shift state, open/close dialogs, today’s shifts, discrepancy banner) with mock and live API wiring, new `e2e/part2.spec.ts` and gateway `flow.spec.ts` coverage, and README updates in staff-portal (EN/VI pairs).

Part 1 Playwright tests in `web/staff-portal/e2e/board.spec.ts` were updated only where cash confirm or manual tickets now require an open shift: tests **3 confirm cash shows handover and clears needs-action**, **4 conflict shows conflict message on confirm cash**, **9 manual ticket uses package price and creates manual order**, **15 hub-down blocks then recovers actions**, **18 keyboard shortcuts**, and **21 no PIN in storage after handover closed** (each calls `openShiftForTest` before the action). Go tests in `api-gateway/devtools/fakepay/schema_test.go` and `api-gateway/internal/gateway/gateway_test.go` were extended for `no_open_shift` and booth access rules.

## Questions

From plan section 11 (PO):

1. Shift person: a typed name as in this version, or later a personal login code for each staff member?
2. Where do real difference reports go: Zalo of the manager and owner, or the area manager app once it exists?
3. Should a difference between shifts (previous closing count differs from next opening count) be reported as this version proposes?
4. Customers paying add-ons by code at the booth: same payment gateway as tickets (8.2)?

Additional gaps not fully decided in the plan:

- **Max extra prints per order (10, proposal in section 8):** confirm enforcement in `shared-contracts/data/addons.json` and booth `POST /addons` matches PO intent.
- **Awaiting-collection reminder at 30 minutes (proposal):** `addonWaitingWarnMin` exists in `web/staff-portal/src/config.ts`; confirm the visual treatment and whether it applies only to add-on cards.
- **Discrepancy delivery:** fakepay logs alerts and exposes them on the staff SSE channel; there is no outbound Zalo or manager-app integration yet—align with question 2 before production.
- **Inter-shift handover difference:** server records a small `recordedHandoverDiffVnd` at open when counts do not match the prior close; clarify with question 3 whether that should ever raise the same “reported” alert as end-of-shift reconciliation.
- **Local e2e in this report:** `npm run e2e` for staff-portal and api-gateway/e2e failed here because Playwright in those packages expects `chromium_headless_shell-1259` under the package’s browser cache, while setup used a root-level `npx playwright install`; CI on this commit still passed—document whether dev setup should always run `playwright install` inside each package directory.
