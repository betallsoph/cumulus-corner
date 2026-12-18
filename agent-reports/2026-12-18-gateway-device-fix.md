# Agent report: gateway device fix

Tested commit: 8eb19f7468d896eb7e2eae878336680d2eaede92
Machine: Linux 6.12.120+ x86_64, go1.27.0, Node v22.24.0

```text

$ lsof -nP -iTCP:4173 -sTCP:LISTEN; lsof -nP -iTCP:4174 -sTCP:LISTEN; true
[exit code 0]

$ cd api-gateway && gofmt -l . && go vet ./... && go test -race -count=1 ./...
devtools/fakepay/heartbeat_test.go
?   	github.com/betallsoph/cumulus-corner/api-gateway/cmd/cumulus-gateway	[no test files]
?   	github.com/betallsoph/cumulus-corner/api-gateway/cmd/fake-payment	[no test files]
ok  	github.com/betallsoph/cumulus-corner/api-gateway/devtools/fakepay	34.973s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog	1.014s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/config	1.021s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/devices	3.416s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/gateway	4.733s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/health	1.019s
ok  	github.com/betallsoph/cumulus-corner/api-gateway/internal/limit	1.312s
[exit code 0]

$ cd api-gateway/e2e && for i in $(seq 10); do echo "--- e2e run $i"; npm run e2e || exit 1; done
--- e2e run 1

> e2e
> playwright test

Building ticket page...

> @cumulus-corner/pos-page@0.1.0 build
> tsc -b && vite build

vite v8.4.2 building client environment for production...
transforming...
✓ 59 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                      0.81 kB │ gzip:  0.39 kB
dist/assets/index-5bRpcnZI.css      44.91 kB │ gzip:  8.55 kB
dist/assets/prod-stub-Di7leA-S.js    0.10 kB │ gzip:  0.11 kB
dist/assets/index-BjcN-94b.js      295.26 kB │ gzip: 92.13 kB

✓ built in 277ms
Building staff board...

> @cumulus-corner/staff-board@0.1.0 build
> tsc -b && vite build

vite v8.4.4 building client environment for production...
transforming...
✓ 42 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                      0.39 kB │ gzip:  0.27 kB
dist/assets/index-CvODkDhv.css      36.03 kB │ gzip:  7.10 kB
dist/assets/prod-stub-D9OK_gC_.js    0.10 kB │ gzip:  0.11 kB
dist/assets/index-CAO9X1VV.js      249.74 kB │ gzip: 77.79 kB

✓ built in 239ms
Building Go binaries...
Dist ready under /agent/repos/cumulus-corner/api-gateway/dist

Running 1 test using 1 worker

(node:11135) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  1 [gateway-flow] › flow.spec.ts:40:3 › Gateway end-to-end › ticket page, staff board, device keys and flows (1ms)


  1) [gateway-flow] › flow.spec.ts:40:3 › Gateway end-to-end › ticket page, staff board, device keys and flows 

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

  1 failed
    [gateway-flow] › flow.spec.ts:40:3 › Gateway end-to-end › ticket page, staff board, device keys and flows 
[exit code 1]

$ cd web/customer-portal/pos && npm run check && npm run e2e

> @cumulus-corner/pos-page@0.1.0 check
> npm run typecheck && npm run lint && npm run test && npm run build && npm run size


> @cumulus-corner/pos-page@0.1.0 typecheck
> tsc -b


> @cumulus-corner/pos-page@0.1.0 lint
> eslint .


> @cumulus-corner/pos-page@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/customer-portal/pos


 Test Files  12 passed (12)
      Tests  78 passed (78)
   Start at  06:26:54
   Duration  1.47s (transform 342ms, setup 0ms, import 631ms, tests 1.36s, environment 1ms)


> @cumulus-corner/pos-page@0.1.0 build
> tsc -b && vite build

vite v8.4.2 building client environment for production...
transforming...
✓ 60 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.81 kB │ gzip:  0.39 kB
dist/assets/index-5bRpcnZI.css   44.91 kB │ gzip:  8.55 kB
dist/assets/server-BKVtJMK_.js    7.22 kB │ gzip:  2.94 kB
dist/assets/index-CpiDnyH6.js   297.00 kB │ gzip: 92.16 kB

✓ built in 243ms

> @cumulus-corner/pos-page@0.1.0 size
> node scripts/check-size.mjs

vite v8.4.2 building client environment for production...
transforming...
✓ 59 modules transformed.
rendering chunks...
computing gzip size...
.dist-prod-check/index.html                      0.81 kB │ gzip:  0.39 kB
.dist-prod-check/assets/index-5bRpcnZI.css      44.91 kB │ gzip:  8.55 kB
.dist-prod-check/assets/prod-stub-Di7leA-S.js    0.10 kB │ gzip:  0.11 kB
.dist-prod-check/assets/index-BjcN-94b.js      295.26 kB │ gzip: 92.13 kB

✓ built in 232ms
Initial bundle size (gzip, VITE_POS_API=/api/payment/pos): JS 89.1 KB, CSS 8.3 KB
  JS files: ./assets/index-BjcN-94b.js
  CSS files: ./assets/index-5bRpcnZI.css

> @cumulus-corner/pos-page@0.1.0 e2e
> playwright test


Running 124 tests using 1 worker

(node:11578) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    1 [ipad-ngang] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return (1ms)
(node:11590) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    2 [ipad-ngang] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step (2ms)
(node:11602) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    3 [ipad-ngang] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections (2ms)
(node:11614) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    4 [ipad-ngang] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line (2ms)
(node:11626) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    5 [ipad-ngang] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent (2ms)
(node:11638) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    6 [ipad-ngang] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package (2ms)
(node:11650) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    7 [ipad-ngang] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return (2ms)
(node:11662) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    8 [ipad-ngang] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return (2ms)
(node:11674) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘    9 [ipad-ngang] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done (2ms)
(node:11686) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   10 [ipad-ngang] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle (1ms)
(node:11698) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   11 [ipad-ngang] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done (2ms)
(node:11710) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   12 [ipad-ngang] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment (2ms)
(node:11722) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   13 [ipad-ngang] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount (2ms)
(node:11734) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   14 [ipad-ngang] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged (2ms)
(node:11746) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   15 [ipad-ngang] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only (1ms)
(node:11758) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   16 [ipad-ngang] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears (1ms)
(node:11770) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   17 [ipad-ngang] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle (1ms)
(node:11782) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   18 [ipad-ngang] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore (1ms)
(node:11794) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   19 [ipad-ngang] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done (2ms)
(node:11806) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   20 [ipad-ngang] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 (2ms)
(node:11818) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   21 [ipad-ngang] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled (2ms)
(node:11830) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   22 [ipad-ngang] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C (2ms)
(node:11842) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   23 [ipad-ngang] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id (2ms)
(node:11854) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   24 [ipad-ngang] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle (2ms)
(node:11866) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   25 [ipad-ngang] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen (3ms)
(node:11878) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   26 [ipad-ngang] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) (3ms)
(node:11890) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   27 [ipad-ngang] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (1ms)
(node:11902) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   28 [ipad-ngang] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (1ms)
(node:11914) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -   29 [ipad-ngang] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   30 [ipad-ngang] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✘   31 [ipad-ngang] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages (0ms)
(node:11926) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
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
  ✘   58 [ipad-doc] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (0ms)
(node:11938) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   59 [ipad-doc] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (2ms)
(node:11950) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -   60 [ipad-doc] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   61 [ipad-doc] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✘   62 [ipad-doc] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages (0ms)
(node:11962) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   63 [ipad-ngang-webkit] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return (2ms)
(node:11974) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   64 [ipad-ngang-webkit] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step (2ms)
(node:11986) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   65 [ipad-ngang-webkit] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections (2ms)
(node:11998) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   66 [ipad-ngang-webkit] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line (2ms)
(node:12010) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   67 [ipad-ngang-webkit] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent (2ms)
(node:12022) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   68 [ipad-ngang-webkit] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package (2ms)
(node:12034) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   69 [ipad-ngang-webkit] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return (2ms)
(node:12046) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   70 [ipad-ngang-webkit] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return (2ms)
(node:12058) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   71 [ipad-ngang-webkit] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done (2ms)
(node:12070) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   72 [ipad-ngang-webkit] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle (2ms)
(node:12082) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   73 [ipad-ngang-webkit] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done (2ms)
(node:12094) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   74 [ipad-ngang-webkit] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment (2ms)
(node:12106) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   75 [ipad-ngang-webkit] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount (2ms)
(node:12118) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   76 [ipad-ngang-webkit] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged (2ms)
(node:12130) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   77 [ipad-ngang-webkit] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only (2ms)
(node:12142) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   78 [ipad-ngang-webkit] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears (2ms)
(node:12154) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   79 [ipad-ngang-webkit] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle (2ms)
(node:12166) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   80 [ipad-ngang-webkit] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore (2ms)
(node:12178) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   81 [ipad-ngang-webkit] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done (2ms)
(node:12190) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   82 [ipad-ngang-webkit] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 (2ms)
(node:12202) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   83 [ipad-ngang-webkit] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled (1ms)
(node:12214) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   84 [ipad-ngang-webkit] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C (2ms)
(node:12226) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   85 [ipad-ngang-webkit] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id (2ms)
(node:12238) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   86 [ipad-ngang-webkit] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle (2ms)
(node:12250) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   87 [ipad-ngang-webkit] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen (2ms)
(node:12262) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   88 [ipad-ngang-webkit] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) (2ms)
(node:12274) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   89 [ipad-ngang-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (2ms)
(node:12286) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   90 [ipad-ngang-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (1ms)
(node:12298) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -   91 [ipad-ngang-webkit] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -   92 [ipad-ngang-webkit] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✘   93 [ipad-ngang-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages (0ms)
(node:12310) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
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
  ✘  120 [ipad-doc-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport (0ms)
(node:12322) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  121 [ipad-doc-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card (1ms)
(node:12334) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  -  122 [ipad-doc-webkit] › e2e/roomio-parity.spec.ts:52:3 › 29 — Roomio parity (getComputedStyle) › every specimen matches roomio (except font size and height)
  -  123 [ipad-doc-webkit] › e2e/roomio-parity.spec.ts:94:3 › 29 — Roomio parity (getComputedStyle) › screenshot POS and roomio primary buttons
  ✘  124 [ipad-doc-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages (0ms)


  1) [ipad-ngang] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [ipad-ngang] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  3) [ipad-ngang] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  4) [ipad-ngang] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  5) [ipad-ngang] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  6) [ipad-ngang] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  7) [ipad-ngang] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  8) [ipad-ngang] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  9) [ipad-ngang] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done ─

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  10) [ipad-ngang] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  11) [ipad-ngang] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done ─────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  12) [ipad-ngang] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  13) [ipad-ngang] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  14) [ipad-ngang] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  15) [ipad-ngang] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only ────

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  16) [ipad-ngang] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  17) [ipad-ngang] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  18) [ipad-ngang] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  19) [ipad-ngang] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  20) [ipad-ngang] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  21) [ipad-ngang] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  22) [ipad-ngang] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C ─

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  23) [ipad-ngang] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  24) [ipad-ngang] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  25) [ipad-ngang] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  26) [ipad-ngang] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  27) [ipad-ngang] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  28) [ipad-ngang] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  29) [ipad-ngang] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang/trace.zip
    Usage:

        npx playwright show-trace test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  30) [ipad-doc] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc/trace.zip
    Usage:

        npx playwright show-trace test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  31) [ipad-doc] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc/trace.zip
    Usage:

        npx playwright show-trace test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  32) [ipad-doc] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc/trace.zip
    Usage:

        npx playwright show-trace test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  33) [ipad-ngang-webkit] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--b6446-Zalo-ticket-and-auto-return-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  34) [ipad-ngang-webkit] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-2-—-Học-Sinh-package-no-Zalo-step-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  35) [ipad-ngang-webkit] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--72d42-age-toggle-keeps-selections-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  36) [ipad-ngang-webkit] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--5f566-one-screen-has-no-Zalo-line-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  37) [ipad-ngang-webkit] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--9e962-valid-phone-without-consent-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  38) [ipad-ngang-webkit] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--25e14-le-count-and-change-package-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  39) [ipad-ngang-webkit] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--2d908-n-2-warning-and-auto-return-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  40) [ipad-ngang-webkit] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-8-—-expire-4b-new-QR-auto-return-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  41) [ipad-ngang-webkit] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-9-—-cash-screen-A-then-Done-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  42) [ipad-ngang-webkit] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--c24dd-te-screen-A-returns-to-idle-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  43) [ipad-ngang-webkit] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-11-—-late-4b-then-Done-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  44) [ipad-ngang-webkit] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--f9f54-unter-screen-B-late-payment-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  45) [ipad-ngang-webkit] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-13-—-wrong-screen-B-wrong-amount-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  46) [ipad-ngang-webkit] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-14-—-duplicate-Done-unchanged-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  47) [ipad-ngang-webkit] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-15-—-bank-off-cash-only-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  48) [ipad-ngang-webkit] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-16-—-bank-drop-QR-disappears-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  49) [ipad-ngang-webkit] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-17-—-hub-down-screen-C-then-idle-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  50) [ipad-ngang-webkit] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--65f7c-ost-on-screen-4-hub-restore-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  51) [ipad-ngang-webkit] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--df8f7--payment-still-reaches-Done-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  52) [ipad-ngang-webkit] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-20-—-reset-to-idle-from-screen-2-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  53) [ipad-ngang-webkit] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--b11e2-f-cancel-screen-B-cancelled-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  54) [ipad-ngang-webkit] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-22-—-unauthorized-screen-C-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  55) [ipad-ngang-webkit] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--9d0a7-keeps-screen-4-and-order-id-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  56) [ipad-ngang-webkit] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8--33939-t-Done-within-30s-then-idle-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  57) [ipad-ngang-webkit] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-25-—-heartbeat-on-correct-screen-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  58) [ipad-ngang-webkit] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/flows-Kiosk-flows-phase-8-26-—-kiosk-on-page-locks-plan-§10--ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  59) [ipad-ngang-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  60) [ipad-ngang-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  61) [ipad-ngang-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-ngang-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  62) [ipad-doc-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/layout-27-—-iPad-layout-bo-1df90-ll-tall-buttons-in-viewport-ipad-doc-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  63) [ipad-doc-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/package-cards-package-card-d9751-r-exactly-one-Selected-card-ipad-doc-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  64) [ipad-doc-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 

    Error: browserType.launch: Executable doesn't exist at /home/ubuntu/.cache/ms-playwright/webkit-2405/pw_run.sh
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc-webkit/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc-webkit/trace.zip
    Usage:

        npx playwright show-trace test-results/screenshots-28-—-Report-sc-5e22f-nd-substates-both-languages-ipad-doc-webkit/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  64 failed
    [ipad-ngang] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return 
    [ipad-ngang] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step 
    [ipad-ngang] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections 
    [ipad-ngang] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line 
    [ipad-ngang] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent 
    [ipad-ngang] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package 
    [ipad-ngang] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return 
    [ipad-ngang] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return 
    [ipad-ngang] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done ──
    [ipad-ngang] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle 
    [ipad-ngang] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done ───────
    [ipad-ngang] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment 
    [ipad-ngang] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount 
    [ipad-ngang] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged 
    [ipad-ngang] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only ──────
    [ipad-ngang] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears ─
    [ipad-ngang] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle 
    [ipad-ngang] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore 
    [ipad-ngang] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done 
    [ipad-ngang] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 
    [ipad-ngang] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled 
    [ipad-ngang] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C ───
    [ipad-ngang] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id 
    [ipad-ngang] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle 
    [ipad-ngang] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen 
    [ipad-ngang] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) 
    [ipad-ngang] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 
    [ipad-ngang] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 
    [ipad-ngang] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 
    [ipad-doc] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 
    [ipad-doc] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 
    [ipad-doc] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:36:3 › Kiosk flows (phase 8) › 1 — demo, Vietnamese, Nhóm Bạn, Zalo, ticket and auto-return 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:51:3 › Kiosk flows (phase 8) › 2 — Học Sinh package, no Zalo step 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:60:3 › Kiosk flows (phase 8) › 3 — English and language toggle keeps selections 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:73:3 › Kiosk flows (phase 8) › 4 — Skip Zalo, Done screen has no Zalo line 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:81:3 › Kiosk flows (phase 8) › 5 — Invalid phone and valid phone without consent 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:98:3 › Kiosk flows (phase 8) › 6 — People count and change package 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:110:3 › Kiosk flows (phase 8) › 7 — Abandon screen 2, warning and auto-return 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:121:3 › Kiosk flows (phase 8) › 8 — expire, 4b, new QR, auto-return 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:138:3 › Kiosk flows (phase 8) › 9 — cash, screen A then Done 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:148:3 › Kiosk flows (phase 8) › 10 — cash-late, screen A returns to idle 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:157:3 › Kiosk flows (phase 8) › 11 — late, 4b then Done 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:166:3 › Kiosk flows (phase 8) › 12 — late-counter, screen B late payment 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:176:3 › Kiosk flows (phase 8) › 13 — wrong, screen B wrong amount 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:184:3 › Kiosk flows (phase 8) › 14 — duplicate, Done unchanged 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:196:3 › Kiosk flows (phase 8) › 15 — bank-off, cash only 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:204:3 › Kiosk flows (phase 8) › 16 — bank-drop, QR disappears 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:214:3 › Kiosk flows (phase 8) › 17 — hub-down, screen C then idle 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:222:3 › Kiosk flows (phase 8) › 18 — hub lost on screen 4, hub restore 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:237:3 › Kiosk flows (phase 8) › 19 — stream-down, payment still reaches Done 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:244:3 › Kiosk flows (phase 8) › 20 — reset to idle from screen 2 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:251:3 › Kiosk flows (phase 8) › 21 — staff-cancel, screen B cancelled 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:259:3 › Kiosk flows (phase 8) › 22 — unauthorized, screen C 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:265:3 › Kiosk flows (phase 8) › 23 — slow, reload keeps screen 4 and order id 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:276:3 › Kiosk flows (phase 8) › 24 — reload after ticket: Done within 30s, then idle 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:289:3 › Kiosk flows (phase 8) › 25 — heartbeat on correct screen 
    [ipad-ngang-webkit] › e2e/flows.spec.ts:311:3 › Kiosk flows (phase 8) › 26 — kiosk: on-page locks (plan §10) 
    [ipad-ngang-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 
    [ipad-ngang-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 
    [ipad-ngang-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 
    [ipad-doc-webkit] › e2e/layout.spec.ts:23:3 › 27 — iPad layout both orientations › every screen: no scroll, tall buttons in viewport 
    [ipad-doc-webkit] › e2e/package-cards.spec.ts:18:3 › package cards by tier › one color per tier, exactly one Selected card 
    [ipad-doc-webkit] › e2e/screenshots.spec.ts:20:3 › 28 — Report screenshots › every screen and substates, both languages 
  60 skipped
[exit code 1]

$ cd web/staff-portal && npm run check && npm run e2e

> @cumulus-corner/staff-board@0.1.0 check
> npm run typecheck && npm run lint && npm run test && npm run build && npm run size


> @cumulus-corner/staff-board@0.1.0 typecheck
> tsc -b


> @cumulus-corner/staff-board@0.1.0 lint
> eslint .


> @cumulus-corner/staff-board@0.1.0 test
> vitest run


 RUN  v4.1.12 /agent/repos/cumulus-corner/web/staff-portal


 Test Files  12 passed (12)
      Tests  76 passed (76)
   Start at  06:27:35
   Duration  933ms (transform 368ms, setup 0ms, import 721ms, tests 317ms, environment 310ms)


> @cumulus-corner/staff-board@0.1.0 build
> tsc -b && vite build

vite v8.4.4 building client environment for production...
transforming...
✓ 45 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.39 kB │ gzip:  0.27 kB
dist/assets/index-CvODkDhv.css   36.03 kB │ gzip:  7.10 kB
dist/assets/server-CMXrCjsU.js   20.33 kB │ gzip:  5.74 kB
dist/assets/index-BL4c1reP.js   247.45 kB │ gzip: 77.03 kB

✓ built in 213ms

> @cumulus-corner/staff-board@0.1.0 size
> node scripts/check-size.mjs

vite v8.4.4 building client environment for production...
transforming...
✓ 42 modules transformed.
rendering chunks...
computing gzip size...
.dist-prod-check/index.html                      0.39 kB │ gzip:  0.27 kB
.dist-prod-check/assets/index-CvODkDhv.css      36.03 kB │ gzip:  7.10 kB
.dist-prod-check/assets/prod-stub-D9OK_gC_.js    0.10 kB │ gzip:  0.11 kB
.dist-prod-check/assets/index-CAO9X1VV.js      249.74 kB │ gzip: 77.79 kB

✓ built in 211ms
Initial bundle (gzip, VITE_STAFF_API=/api/payment/staff): JS 75.2 KB, CSS 6.9 KB

> @cumulus-corner/staff-board@0.1.0 e2e
> playwright test


Running 66 tests using 1 worker

(node:12751) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   1 [desk-2560] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (1ms)
(node:12763) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   2 [desk-2560] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:12775) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   3 [desk-2560] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (1ms)
(node:12787) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   4 [desk-2560] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (1ms)
(node:12799) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   5 [desk-2560] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (1ms)
(node:12811) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   6 [desk-2560] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (1ms)
(node:12823) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   7 [desk-2560] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (1ms)
(node:12835) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   8 [desk-2560] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (1ms)
(node:12847) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘   9 [desk-2560] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (1ms)
(node:12859) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  10 [desk-2560] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (1ms)
(node:12871) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  11 [desk-2560] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (1ms)
(node:12883) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  12 [desk-2560] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (1ms)
(node:12895) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  13 [desk-2560] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (1ms)
(node:12907) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  14 [desk-2560] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (1ms)
(node:12919) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  15 [desk-2560] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (1ms)
(node:12931) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  16 [desk-2560] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (1ms)
(node:12943) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  17 [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (1ms)
(node:12955) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  18 [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (2ms)
(node:12967) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  19 [desk-2560] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1ms)
(node:12979) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  20 [desk-2560] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (1ms)
(node:12991) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  21 [desk-2560] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (1ms)
(node:13003) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  22 [desk-2560] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes (1ms)
(node:13015) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  23 [desk-2048] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (1ms)
(node:13027) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  24 [desk-2048] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:13039) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  25 [desk-2048] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (1ms)
(node:13051) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  26 [desk-2048] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (1ms)
(node:13063) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  27 [desk-2048] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (1ms)
(node:13075) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  28 [desk-2048] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (1ms)
(node:13087) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  29 [desk-2048] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (1ms)
(node:13100) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  30 [desk-2048] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (1ms)
(node:13112) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  31 [desk-2048] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (2ms)
(node:13124) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  32 [desk-2048] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (1ms)
(node:13136) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  33 [desk-2048] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (1ms)
(node:13148) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  34 [desk-2048] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (2ms)
(node:13160) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  35 [desk-2048] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (1ms)
(node:13172) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  36 [desk-2048] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (1ms)
(node:13184) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  37 [desk-2048] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (1ms)
(node:13196) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  38 [desk-2048] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (1ms)
(node:13208) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  39 [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (1ms)
(node:13220) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  40 [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (2ms)
(node:13232) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  41 [desk-2048] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1ms)
(node:13244) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  42 [desk-2048] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (1ms)
(node:13256) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  43 [desk-2048] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (1ms)
(node:13268) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  44 [desk-2048] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes (2ms)
(node:13280) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  45 [desk-1920] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock (1ms)
(node:13292) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  46 [desk-1920] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll (1ms)
(node:13304) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  47 [desk-1920] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action (1ms)
(node:13316) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  48 [desk-1920] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash (1ms)
(node:13328) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  49 [desk-1920] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount (1ms)
(node:13340) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  50 [desk-1920] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note (1ms)
(node:13352) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  51 [desk-1920] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled (2ms)
(node:13364) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  52 [desk-1920] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history (2ms)
(node:13376) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  53 [desk-1920] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order (2ms)
(node:13388) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  54 [desk-1920] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows (1ms)
(node:13400) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  55 [desk-1920] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle (1ms)
(node:13412) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  56 [desk-1920] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only (1ms)
(node:13424) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  57 [desk-1920] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line (1ms)
(node:13436) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  58 [desk-1920] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order (1ms)
(node:13448) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  59 [desk-1920] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions (1ms)
(node:13460) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  60 [desk-1920] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board (1ms)
(node:13472) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  61 [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line (1ms)
(node:13484) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  62 [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts (1ms)
(node:13496) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  63 [desk-1920] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px (1ms)
(node:13508) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  64 [desk-1920] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check (1ms)
(node:13520) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  65 [desk-1920] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed (1ms)
(node:13532) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✘  66 [desk-1920] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes (1ms)


  1) [desk-2560] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 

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

  2) [desk-2560] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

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

  3) [desk-2560] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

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

  4) [desk-2560] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 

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

  5) [desk-2560] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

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

  6) [desk-2560] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ───────────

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

  7) [desk-2560] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 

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

  8) [desk-2560] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 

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

  9) [desk-2560] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 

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

  10) [desk-2560] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 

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

  11) [desk-2560] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ──────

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

  12) [desk-2560] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 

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

  13) [desk-2560] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ────────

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

  14) [desk-2560] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ───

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

  15) [desk-2560] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions 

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

  16) [desk-2560] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ───────────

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

  17) [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ──────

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

  18) [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ──────────────────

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

  19) [desk-2560] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ───────────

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

  20) [desk-2560] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check 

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

  21) [desk-2560] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 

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

  22) [desk-2560] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ──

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

  23) [desk-2048] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 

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

  24) [desk-2048] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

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

  25) [desk-2048] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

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

  26) [desk-2048] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 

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

  27) [desk-2048] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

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

  28) [desk-2048] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ──────────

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

  29) [desk-2048] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 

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

  30) [desk-2048] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 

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

  31) [desk-2048] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 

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

  32) [desk-2048] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 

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

  33) [desk-2048] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ──────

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

  34) [desk-2048] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 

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

  35) [desk-2048] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ────────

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

  36) [desk-2048] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ───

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

  37) [desk-2048] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions 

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

  38) [desk-2048] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ───────────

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

  39) [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ──────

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

  40) [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ──────────────────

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

  41) [desk-2048] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ───────────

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

  42) [desk-2048] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check 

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

  43) [desk-2048] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 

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

  44) [desk-2048] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ──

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

  45) [desk-1920] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 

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

  46) [desk-1920] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 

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

  47) [desk-1920] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 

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

  48) [desk-1920] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 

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

  49) [desk-1920] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 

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

  50) [desk-1920] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ──────────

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

  51) [desk-1920] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 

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

  52) [desk-1920] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 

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

  53) [desk-1920] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 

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

  54) [desk-1920] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 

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

  55) [desk-1920] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ──────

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

  56) [desk-1920] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 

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

  57) [desk-1920] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ────────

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

  58) [desk-1920] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ───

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

  59) [desk-1920] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions 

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

  60) [desk-1920] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ───────────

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

  61) [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ──────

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

  62) [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ──────────────────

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

  63) [desk-1920] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ───────────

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

  64) [desk-1920] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check 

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

  65) [desk-1920] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 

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

  66) [desk-1920] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ──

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

  66 failed
    [desk-2560] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-2560] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-2560] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-2560] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-2560] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-2560] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-2560] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-2560] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-2560] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-2560] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 
    [desk-2560] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-2560] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-2560] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-2560] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-2560] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-2560] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-2560] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-2560] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-2560] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-2560] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-2560] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-2560] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ────
    [desk-2048] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-2048] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-2048] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-2048] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-2048] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-2048] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-2048] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-2048] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-2048] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-2048] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 
    [desk-2048] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-2048] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-2048] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-2048] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-2048] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-2048] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-2048] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-2048] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-2048] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-2048] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-2048] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-2048] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ────
    [desk-1920] › e2e/board.spec.ts:16:3 › Staff board › 1 demo loads three columns and ticking clock 
    [desk-1920] › e2e/board.spec.ts:34:3 › Staff board › 2 rush needs-action scrolls without page horizontal scroll 
    [desk-1920] › e2e/board.spec.ts:62:3 › Staff board › 3 confirm cash shows handover and clears needs-action 
    [desk-1920] › e2e/board.spec.ts:77:3 › Staff board › 4 conflict shows conflict message on confirm cash 
    [desk-1920] › e2e/board.spec.ts:89:3 › Staff board › 5 issue ticket requires note on late and wrong amount 
    [desk-1920] › e2e/board.spec.ts:121:3 › Staff board › 6 resolve duplicate with note ────────────
    [desk-1920] › e2e/board.spec.ts:136:3 › Staff board › 7 cancel requires note and sets cancelled 
    [desk-1920] › e2e/board.spec.ts:173:3 › Staff board › 8 reveal pin opens handover and records history 
    [desk-1920] › e2e/board.spec.ts:184:3 › Staff board › 9 manual ticket uses package price and creates manual order 
    [desk-1920] › e2e/board.spec.ts:199:3 › Staff board › 10 status filter counts match visible rows 
    [desk-1920] › e2e/board.spec.ts:214:3 › Staff board › 11 ipad-offline and reset to idle ────────
    [desk-1920] › e2e/board.spec.ts:235:3 › Staff board › 12 two-ipads reset affects one device only 
    [desk-1920] › e2e/board.spec.ts:250:3 › Staff board › 13 bank-off shows red bank line ──────────
    [desk-1920] › e2e/board.spec.ts:256:3 › Staff board › 14 stream-down polls new panel order ─────
    [desk-1920] › e2e/board.spec.ts:265:3 › Staff board › 15 hub-down blocks then recovers actions ─
    [desk-1920] › e2e/board.spec.ts:290:3 › Staff board › 16 unauthorized covers board ─────────────
    [desk-1920] › e2e/board.spec.ts:295:3 › Staff board › 17 zalo-fail row shows error line ────────
    [desk-1920] › e2e/board.spec.ts:300:3 › Staff board › 18 keyboard shortcuts ────────────────────
    [desk-1920] › e2e/board.spec.ts:319:3 › Staff board › 19 layout body at least 16px ─────────────
    [desk-1920] › e2e/board.spec.ts:370:3 › Staff board › 20 visible strings from copy spot-check ──
    [desk-1920] › e2e/board.spec.ts:382:3 › Staff board › 21 no PIN in storage after handover closed 
    [desk-1920] › e2e/board.spec.ts:394:3 › Screenshots › 22 scenario screenshots at desk sizes ────
[exit code 1]
```

## What I changed

1. **fakepay `recordHeartbeat`**: staff live `device` SSE when a heartbeat creates a device or changes screen, order id, language, build, or online (15s last-seen window); no event when only `lastSeenAt` advances. Go tests `TestRecordHeartbeatBroadcastsOnMeaningfulChange` and `TestRecordHeartbeatSkipsWhenOnlyTimeChanges`.
2. **`web/staff-portal/src/state/useBoard.ts`**: on live channel reconnect after a prior connect (not the first connect), call `refreshAll()` once; kept the `connectedRef` / effect-deps fix from `b1ef1a5`. Unit test in `tests/unit/useBoard.test.ts`.

Before Playwright config edits, port check:

```text
$ lsof -nP -iTCP:4173 -sTCP:LISTEN
(no listener)

$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4173/
000
```

Also: `api-gateway/e2e/global-setup.ts` polls staff and iPad device links every 200 ms (10 s cap); `--strictPort` on Vite preview in both Playwright configs.

Fix commits: `0fc23f0b98925650933be368d8138f22ecd5c0b1` (device SSE, reconnect refresh, e2e poll, strictPort), `8eb19f7468d896eb7e2eae878336680d2eaede92` (useBoard test/jsdom), `902988929e37704dc4864f9122d54ee9ef2d8d29` (gofmt heartbeat test).
