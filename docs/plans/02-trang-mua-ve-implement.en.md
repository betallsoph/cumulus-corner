# Implementation steps: Ticket page on the door iPad

This file is for the agent writing the code. Follow the phases in order; tick every box of a phase before moving to the next one.

- Plan (what and why): [`02-trang-mua-ve.en.md`](02-trang-mua-ve.en.md). This file only says how. If the two files disagree, follow the plan and note the difference in the report.
- Vietnamese version: [`02-trang-mua-ve-implement.md`](02-trang-mua-ve-implement.md) and [`02-trang-mua-ve.md`](02-trang-mua-ve.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).
- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese).

---

## Rules for the agent

1. **Do not invent features.** Build only what the plan says. Where the plan is silent, pick the simplest option that does not change the customer flow, and list it as a question in the handover report.
2. **Do not change anything marked "Decided".** Implement "Proposed" items as proposed, but every number goes in `src/config.ts` and every piece of copy in `src/i18n.ts`.
3. **No emoji, no icons** anywhere on the page (docx 13.7). That includes arrows and check marks drawn as graphics. Text only.
4. **No hard-coded text in the UI**; everything the customer sees goes through `t()` from `src/i18n.ts`.
5. **Do not edit** `docs/cumulus-plan-context-global.docx`, the upload page, or any folder other than those listed in this file.
6. **Libraries:** only the packages listed in phase 2. If you need another one, stop and write the reason in the report.
7. **Git:** work on a separate branch, suggested name `pos-page`. One commit per phase, commit messages in English describing what was done. Push to GitHub and merge into `main` only as the PO says when assigning the work; if the PO says nothing, do not push and do not merge.
8. **After every phase, `npm run check` must pass** (from phase 2 on). Fix failures; never skip or disable tests.
9. **Language** (PO decided 15/12): code, code comments, variable and function names, commit messages and the handover report are in English. Each part's own documents (README, API contract, plan files) have two versions: the base file name is Vietnamese, the file with the `.en.md` suffix is English, matching section by section. Customer-facing copy still follows `src/i18n.ts` (Vietnamese and English).
10. **The UI is copied from roomio**, never invented (plan section 4, "Shared UI"). The roomio repo is read-only; change nothing in it.

## Tools

- Node 22.12 or newer, npm (like the upload page; no pnpm for this page).
- Test browser: Playwright with WebKit (closest to iPad Safari). If WebKit cannot be downloaded, use Chromium with the same viewport sizes and say so in the report.

## Folder tree when done

```
shared-contracts/
├── README.md                    (new) explains the folders, Vietnamese
├── README.en.md                 (new) English version
├── api/
│   ├── pos.md                   (new) ticket page API contract, Vietnamese
│   ├── pos.en.md                (new) English version
│   └── pos.openapi.yaml         Swagger version of the same contract
├── data/
│   └── packages.json            (new) the 5 packages
└── schemas/
    ├── common.schema.json       (new) Text, Lang
    ├── package.schema.json      (new) Package, Catalog
    └── pos.schema.json          (new) PosStatus, Order, CreateOrderRequest, Heartbeat, ErrorBody

web/customer-portal/pos/
├── README.md                    Vietnamese
├── README.en.md                 English
├── .env.example
├── index.html
├── package.json
├── package-lock.json
├── playwright.config.ts
├── tsconfig*.json
├── vite.config.ts
├── public/
│   ├── manifest.webmanifest
│   ├── robots.txt
│   └── samples/                 temporary sample photos (4 labeled color tiles)
├── scripts/
│   └── check-size.mjs
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── config.ts                every temporary number
│   ├── i18n.ts                  all copy, vi and en
│   ├── format.ts                money, time, countdown, phone, PIN
│   ├── phone.ts                 phone validation and conversion
│   ├── clock.ts                 server time
│   ├── storage.ts               pos.currentOrderId, pos.deviceKey
│   ├── api/
│   │   ├── types.ts             types from the contract
│   │   ├── errors.ts
│   │   ├── client.ts            real server calls
│   │   ├── sse.ts               live channel reader
│   │   ├── index.ts             picks real or mock
│   │   └── mock/
│   │       ├── server.ts        mock server
│   │       ├── scenarios.ts     scenarios
│   │       └── Panel.tsx        simulation panel (&panel=1)
│   ├── flow/
│   │   ├── flow.ts              flow controller, pure function
│   │   ├── effects.ts           runs the effects the controller asks for
│   │   └── useFlow.ts           React binding
│   ├── components/              Button, StepBar, LangToggle, QrCode, Keypad, Countdown, IdleWarning, AutoReturn, MockBanner
│   ├── screens/                 Idle, Package, Info, Payment, Done, Cash, Counter, Paused
│   └── styles/
│       └── global.css
├── tests/
│   ├── unit/
│   ├── contract/
│   └── integration/
└── e2e/
```

---

## Phase 0. Read first

- [ ] Read all of `docs/plans/02-trang-mua-ve.en.md`.
- [ ] Read docx sections 7.1, 7.6, 8, 9.3, 13.1, 13.2, 13.3, 13.5, 13.6, 13.7. If you cannot read docx files, the plan is enough; it quotes everything needed.
- [ ] Read the upload page `web/customer-portal/upload/` to follow the same approach: `README.md`, `src/scripts/api.ts` (contract summarized at the top, mock chosen with an address parameter), `src/i18n.ts`, `src/styles/global.css` (palette).
- [ ] Create branch `pos-page`.

**Done when:** you understand the 5 main screens, 3 side screens, the reminder overlay, the API contract and the scenario list.

## Phase 1. Contract in shared-contracts

- [ ] `shared-contracts/schemas/common.schema.json`: `Lang` (`"vi" | "en"`), `Text` (`{ vi, en }`, both required, non-empty). JSON Schema 2020-12. `$id` is the file name, e.g. `"$id": "common.schema.json"`.
- [ ] `shared-contracts/schemas/package.schema.json`: `Package` and `Catalog` exactly as plan section 8.2. `additionalProperties: false`. `priceVnd` is a positive integer. `poses` and `maxPeople` are positive integers or `null`.
- [ ] `shared-contracts/schemas/pos.schema.json`: the remaining types of section 8.2 in `$defs`, plus `ErrorBody` (`{ error: { code, message } }`). Time fields use `"format": "date-time"`. `pin` matches `^[0-9]{6}$`. `zaloPhone` matches `^84[0-9]{9}$` or is `null`.
- [ ] `shared-contracts/data/packages.json`: shaped as `Catalog` (`{ "packages": [...] }`), values copied exactly from plan section 8.7, nothing added or removed.
- [ ] `shared-contracts/api/pos.md` (Vietnamese, from section 8 of the Vietnamese plan) and `pos.en.md` (English, from section 8 of this English plan): turn plan sections 8.1 to 8.6 into the contract document, with the header line "Proposed version, to be decided when building api-gateway and payment". From then on this document is the contract's source.
- [ ] `shared-contracts/api/pos.openapi.yaml`: Swagger version of the same contract (the PO asked for it). OpenAPI 3.1 (it can read JSON Schema 2020-12), referencing the files in `shared-contracts/schemas/` with `$ref` instead of copying types.
- [ ] `shared-contracts/README.md` and `README.en.md`: a few lines: `schemas/` is the source of data types, `data/` holds shared data, `api/` holds each page's contract; frame coordinates go in `layout/` (docx 4.5).

**Check:** there is no Node project yet in this phase; contract tests run in phase 4. Re-open each JSON file and check the syntax (e.g. `node -e "JSON.parse(require('fs').readFileSync(process.argv[1]))" <file>`).

**Commit:** "Add ticket page API contract and 5-package data to shared-contracts".

## Phase 2. Project scaffold

- [ ] In `web/customer-portal/` run `npm create vite@latest pos -- --template react-ts`. Use the latest stable versions at the time; record the React, Vite, TypeScript and Playwright versions in the README.
- [ ] Remove the Vite template leftovers (logo, `App.css`, the sample counter, images in `src/assets`).
- [ ] `package.json`:
  - `"name": "@cumulus-corner/pos-page"`, `"private": true`, `"description": "Self-service ticket page for the door iPad"`, `"engines": { "node": ">=22.12.0" }`.
  - Scripts: `dev` (`vite --host`), `build` (`tsc -b && vite build`), `preview` (`vite preview --host`), `typecheck`, `lint` (the template's ESLint), `test` (`vitest run`), `size` (`node scripts/check-size.mjs`), `e2e` (`playwright test`), `check` (typecheck, lint, test, build, size in sequence; stop at the first failure).
- [ ] Allowed packages:
  - Runtime: `react`, `react-dom`, one small QR library with no dependencies (e.g. `qrcode-generator`) rendering SVG.
  - Dev only: `vite`, `@vitejs/plugin-react`, `typescript`, the template's ESLint, `vitest`, `ajv`, `ajv-formats`, `@playwright/test`.
  - UI: `tailwindcss` and `@tailwindcss/vite`, exactly the versions locked in roomio's `package-lock.json`.
  - Not allowed: router libraries, state management libraries, i18n libraries, UI component libraries, CSS frameworks other than the Tailwind above, icon libraries.
- [ ] `vite.config.ts`: `base: "./"` (works under any path on the server), `build.target: "safari16"`, `server.host: true`, `server.port: 5173`.
- [ ] `tsconfig`: `strict` on. Allow JSON imports (to read `shared-contracts/data/packages.json` and the schemas).
- [ ] `index.html`:
  - `<html lang="vi">`, `<title>Cumulus Corner</title>`.
  - `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">`.
  - `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="default">`, `<meta name="theme-color" content="#EDF1EF">`, `<meta name="robots" content="noindex">`.
  - `<link rel="manifest" href="./manifest.webmanifest">`.
- [ ] `public/manifest.webmanifest`: `name` "Cumulus Corner", `short_name` "Mua vé", `display` "standalone", `start_url` "./", `background_color` and `theme_color` "#EDF1EF". No logo yet, so no `icons` (note it in the report).
- [ ] `public/robots.txt`: disallow everything.
- [ ] `public/samples/`: 4 temporary images (JPEG or SVG, each under 100KB), palette-colored backgrounds, labeled "Ảnh mẫu 1" to "Ảnh mẫu 4".
- [ ] `.env.example`: the English comment "Ticket API base address via api-gateway (not built yet). Leave empty to run on mock data." and `VITE_POS_API=`.
- [ ] `scripts/check-size.mjs`, temporary version: only print the sizes of the files in `dist/`, no failures yet. Phase 9 completes it.
- [ ] `src/App.tsx` temporarily shows one line of text so `npm run dev` works.

**Check:** `npm install`, `npm run dev` opens, `npm run check` passes (with no tests yet, configure `vitest run` with `passWithNoTests`, or add one small test).

**Commit:** "Scaffold the ticket page (Vite, React, TypeScript)".

## Phase 3. Foundations without UI

Every file comes with tests in `tests/unit/`.

- [ ] `src/config.ts`: exactly the names and values in plan section 5. One English comment per line with the source ("docx 13.2: 60 to 90 seconds" or "proposed, not decided").
- [ ] `src/i18n.ts`:
  - Sets `vi` and `en` with exactly the keys and copy of plan section 11.
  - TypeScript types force `en` to have exactly the keys of `vi` (missing or extra keys fail compilation).
  - `t(lang, key, vars?)` fills `{name}` placeholders. A missing variable keeps `{name}` and logs an error in dev mode.
  - Tests: both sets have the same keys; no empty strings; no emoji (check with `\p{Extended_Pictographic}`); every `{name}` in `vi` also appears in `en` for the same key.
- [ ] `src/format.ts`:
  - `money(vnd, lang)`: `99000` becomes `99.000đ` (vi), `99,000 VND` (en).
  - `clockTime(iso, lang)`: `15:40`, 24-hour, in Vietnam time (`Asia/Ho_Chi_Minh`), independent of the iPad's time zone.
  - `countdown(ms)`: `04:52`; negative values give `00:00`.
  - `phoneTyping(digits)`: `0912345678` becomes `0912 345 678` (grouped progressively while typing).
  - `phoneMasked(e164)`: `84912345678` becomes `0912 *** 678`.
  - `pinGrouped(pin)`: `482913` becomes `482 913`.
- [ ] `src/phone.ts`:
  - `isValidVnMobile(digits)`: exactly 10 digits, starts with 0, second digit 3, 5, 7, 8 or 9.
  - `toZaloFormat(digits)`: `0912345678` becomes `84912345678`.
  - The keypad accepts at most 10 digits.
- [ ] `src/clock.ts`: keeps the server time offset (plan section 8.6); `now()` returns corrected time. Test with a fake clock.
- [ ] `src/storage.ts`: read, write, clear `pos.currentOrderId`; read `pos.deviceKey`. Wrap errors: if browser storage is unavailable, treat it as empty and keep running. Never store the PIN.

**Check:** `npm run check` passes.

**Commit:** "Ticket page foundations: config, bilingual copy, formatting, phone numbers".

## Phase 4. Server layer

- [ ] `src/api/types.ts`: types exactly as plan section 8.2.
- [ ] `src/api/errors.ts`: an `ApiError` class with `kind`: `invalid`, `unauthorized`, `notFound`, `paymentOffline`, `network`. Mapping per the error table in plan section 8.1.
- [ ] The shared interface implemented by both the real and the mock server:

```ts
export interface PosApi {
  readonly mock: boolean;
  getCatalog(): Promise<Catalog>;
  getStatus(): Promise<PosStatus>;
  createOrder(req: CreateOrderRequest): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  payCash(id: string): Promise<Order>;
  renew(id: string): Promise<Order>;
  leave(id: string): Promise<void>;
  heartbeat(hb: Heartbeat): Promise<void>;
  subscribe(h: StreamHandlers): () => void; // returns an unsubscribe function
}

export interface StreamHandlers {
  onOrder(order: Order): void;
  onStatus(status: PosStatus): void;
  onCatalog(): void;
  onReset(): void;
  onConnection(up: boolean): void;
}
```

- [ ] `src/api/client.ts` (real server):
  - Calls `{VITE_POS_API}` + the routes in section 8.3.
  - Sends `Authorization: Device <key>` when `pos.deviceKey` exists.
  - Every call times out after 8 seconds; a timeout is a `network` error.
  - Starts with a summary of the contract (in English) pointing to `shared-contracts/api/pos.en.md`, like the upload page's `api.ts`.
- [ ] `src/api/sse.ts`:
  - An event parser for the text stream that handles lines split across reads, `\r\n` line endings, multiple `data:` lines per event, and comment lines starting with `:`.
  - Connects with `fetch` (sending `Authorization`) and reads `response.body`.
  - Reconnects per plan section 8.5: wait 1, 2, 5, 10 seconds; reconnect after `streamSilenceSec` of silence; report `onConnection(true/false)`.
- [ ] `src/api/mock/server.ts` and `scenarios.ts` (mock server):
  - Implements `PosApi`, including `subscribe`, with the scenarios of plan section 9.
  - Reads the packages straight from `shared-contracts/data/packages.json`.
  - Uses only `setTimeout` and `Date.now()` for time (so tests can fast-forward). Scheduled scenario events must fire on time by themselves, not wait until the page next calls the mock.
  - Short order codes are "D" plus 3 digits, e.g. `D417`; queue numbers are "A" plus 3 digits counting up from `A021`; PINs are 6 random digits; the mock QR is the string `MAU THU - KHONG CHUYEN TIEN`.
  - In mock mode, expose a controller on `window.__posMock` with functions matching the simulation panel buttons (plan section 9): `pay("ok" | "wrong" | "late-ticket" | "late-no-ticket")`, `confirmCash()`, `staffReset()`, `staffCancel()`, `bank(online)`, `hub(up)`, `stream(up)`, `queue(delta)`, `heartbeats()` (returns the status reports received). Automated tests use these.
- [ ] `src/api/index.ts`: with `VITE_POS_API` use `client.ts`; without it `import()` the mock. Make sure the real build does not include mock code (see phase 9).
- [ ] Tests:
  - `tests/unit/sse.test.ts`: parse events from data split randomly into chunks.
  - `tests/contract/contract.test.ts`: load the 3 schema files with `ajv` and `ajv-formats`; validate `packages.json`; run every mock scenario with a fake clock and validate everything the mock returns (including events) against the schemas. Also check: every route (path and method) in the table of `pos.md` exists in `pos.openapi.yaml` and vice versa; every `$ref` in the OpenAPI file points to an existing schema file and definition.
  - `tests/integration/client.test.ts`: start a small Node HTTP server inside the test that follows the contract; check that `client.ts` calls the right routes with the right `Authorization`, maps error codes correctly, reads the live channel over real HTTP, and reconnects when the server drops the connection.

**Check:** `npm run check` passes.

**Commit:** "Ticket page API client, live event stream and mock server".

## Phase 5. Flow controller

The screen flow lives in **one pure function** so it can be fully tested without a browser.

- [ ] `src/flow/flow.ts`: `step(state, event, now) => { state, effects }`.
  - `state` holds: the current screen (the screens of plan section 4; Payment has sub-states 4a, 4b, 4c, 4d plus "creating" and "create failed"; side screen B has a reason; side screen C has a reason), language, package list, general status, chosen package and group size, the phone being typed, consent, current order, last touch time, time the current screen was entered, whether the reminder overlay is shown, consecutive network failures, since when the server is lost.
  - `event` is what happens: customer actions (start in a language, switch language, pick package, pick group size, continue, back, type digit, delete, clear, tick consent, skip Zalo, pay cash, renew code, change package, back to start, done, "I'm still here", any touch), server answers (order created, order failed by kind, order changed, status changed, package list changed, staff reset, channel up or down, network failure, call succeeded), and a `tick` every second.
  - `effects` is a list of things to do, as plain data: create order, switch to cash, renew, report left, save order id, clear order id, reload packages, fetch order, fetch status.
  - Every timer (reminder, auto return, code expiry, server lost too long) is computed in `tick` by comparing `now` with timestamps in `state`. No scattered `setTimeout`s.
  - Clocks use `now` corrected to server time.
- [ ] `src/flow/effects.ts`: takes `effects`, calls `PosApi`, feeds results back as `event`s.
- [ ] `src/flow/useFlow.ts`: React binding (`useReducer` or equivalent); runs `tick` every second, listens to `subscribe`, sends a status report every `heartbeatSec` seconds, runs recovery (plan section 6.3) on load and on reconnect, listens for touches anywhere to report "any touch".
- [ ] `tests/unit/flow.test.ts` must contain at least these cases, one test each:
  1. Pressing "Tiếng Việt" or "English" on Idle goes to screen 2 in that language.
  2. Without both a package and a group size, "Tiếp tục" does nothing.
  3. Switching to a package whose maximum is below the chosen group size clears the group size.
  4. A `digital = false` package goes straight from screen 2 to screen 4; packages with digital copies go through screen 3.
  5. Screen 3: an invalid number does not continue; a valid number without consent does not continue; a valid number with consent continues and sends `zaloPhone` in 84 form; skipping sends `zaloPhone: null`, `zaloConsent: false`.
  6. Entering screen 4 with the bank up creates a `bank` order; with the bank down, goes to 4c without creating an order.
  7. A `paymentOffline` error on create goes to 4c.
  8. An order with a `ticket` goes to screen 5 in every order status.
  9. The table in plan section 6.2: every `order.status` leads to the right screen.
  10. Passing `bank.expiresAt` goes to 4b; no touch in 4b for `qrExpiredReturnSec` seconds returns to Idle and emits a "report left" effect.
  11. Screens 2, 3: 60 seconds without touch shows the reminder; 15 more seconds returns to Idle; a touch restarts the count.
  12. Screen 4: no reminder even after 5 minutes without touch.
  13. Screen 5 returns to Idle after `doneReturnSec`; "Xong" returns immediately.
  14. Side screen A returns after `cashReturnSec`; if the order gets a ticket before that, it goes to screen 5.
  15. Staff reset: back to Idle; with an order awaiting payment, emits "report left" and clears the saved order id.
  16. Bank going down during 4a switches to the state that hides the QR and shows the order code.
  17. In 4a, `hubLostAfterFails` consecutive network failures show the "Đang mất kết nối" strip with the QR still visible; after `hubLostOnPaymentGraceSec` it goes to side screen C with the order code.
  18. On other screens, `hubLostAfterFails` consecutive network failures go to side screen C; a successful call runs recovery.
  19. A 401 anywhere goes to side screen C with the not-authorized reason.
  20. Returning to Idle switches back to Vietnamese, clears choices and the phone number, and reloads the package list.
  21. Recovery: one test per branch of plan section 6.3.

**Check:** `npm run check` passes.

**Commit:** "Ticket page screen flow controller with tests".

## Phase 6. UI

- [ ] UI copied from roomio (plan section 4, "Shared UI"; read roomio at `~/Desktop/xxx/roomio` on the PO's Mac, or the repo `betallsoph/roomio`):
  - Read every source file in the plan's table.
  - Copy the CSS rules of `layout.css` verbatim into `src/styles/global.css`, keeping class names and every number.
  - Copy Google Sans (400, 500, 700) into `public/fonts/` and declare `@font-face` exactly like roomio.
  - Write a hook `src/components/useRoomioTap.ts` (or similar) that behaves exactly like the three page-wide handlers in `+layout.svelte` and `tap-target.ts`: same events, same 100ms, touch only, same element selectors.
  - Apply the right style to each element: primary button, secondary button, package card, VIP Đêm card, step bar, group size picker, window chrome, grid background (per the plan).
  - Package cards: background by tier exactly as the table in plan screen 2; the selected card in roomio's pressed pose, with the `pkg.selected` label.
- [ ] `src/styles/global.css` (ticket page specific):
  - Body text 20px, titles 36 to 44px, queue number and PIN 72px or more; numbers use `font-variant-numeric: tabular-nums`.
  - Buttons at least 64px tall, spaced for fingers.
  - Kiosk hardening: `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, `overscroll-behavior: none`. Block the long-press menu (`contextmenu`).
  - Safe areas via `env(safe-area-inset-*)`.
  - `prefers-reduced-motion`: disable all motion.
- [ ] Shared pieces in `src/components/`: `Button` (a real `<button>`), `StepBar`, `LangToggle`, `QrCode` (SVG from the string; in mock mode overlay `pay.mockQr`), `Keypad`, `Countdown`, `IdleWarning`, `AutoReturn` (the "Tự về màn chờ sau {s} giây" line), `MockBanner`.
- [ ] 8 screens in `src/screens/`, exactly as plan section 4, every string from `t()`:
  - [ ] `Idle`: sample photos changing every `slideSec` seconds, two start buttons, queue line (three variants, or hidden).
  - [ ] `Package`: step bar, 5 package cards, VIP Đêm highlighted, group size row, "Tiếp tục", "Quay lại". Landscape: 5 cards in a row; portrait: a vertical list.
  - [ ] `Info`: number field, keypad, invalid-number message, consent, "Tiếp tục", "Bỏ qua, không dùng Zalo" with its note, "Quay lại".
  - [ ] `Payment`: creating, create failed, 4a, 4b, 4c (two sentences), 4d. `aria-live="polite"` on the status line.
  - [ ] `Done`: queue number, split PIN, three instruction lines, Zalo line (masked), "Xong", auto-return line.
  - [ ] `Cash`: side screen A.
  - [ ] `Counter`: side screen B with three reasons.
  - [ ] `Paused`: side screen C with two reasons, with the order code when present.
- [ ] No text `<input>`, no `<textarea>`, no external links. Consent is a toggle button (`role="checkbox"`, `aria-checked`), not a small `<input type="checkbox">`.
- [ ] `<html lang>` follows the current language.
- [ ] Mock mode: `MockBanner` at the bottom edge; `&panel=1` shows `Panel.tsx` on the right with the buttons of plan section 9 and the latest status report.

**Check:** `npm run check` passes. Open `npm run dev` yourself and go through every screen in both languages and both orientations (resize the browser to 1180×820 and 820×1180).

**Commit:** "Ticket page UI: 5 main screens and 3 side screens".

## Phase 7. Wiring and kiosk behavior

- [ ] Real status reports: every `heartbeatSec` seconds send the current screen (names in plan section 7), language, order id, `build`.
- [ ] `build` is `version` from `package.json` plus the short commit hash at build time if available (e.g. `pos-0.1.0+abc1234`), injected with Vite's `define`.
- [ ] Real live channel; poll while it is down per plan section 8.5.
- [ ] Recovery runs on page load and on server reconnect.
- [ ] The package list reloads on returning to Idle, on a `catalog` event, and every `catalogRefreshMin` minutes while on Idle.
- [ ] The Idle slideshow pauses while the page is hidden.

**Check:** `npm run check` passes. Manually run the `demo`, `stream-down`, `hub-drop`, `reset` scenarios with `npm run dev` and `?demo=...&panel=1`.

**Commit:** "Wire heartbeat, live stream and recovery into the ticket page".

## Phase 8. Browser tests

- [ ] `playwright.config.ts`:
  - Run against the real build in mock mode: `npm run build && npm run preview -- --port 4173`.
  - Two projects: `ipad-ngang` with `devices["iPad Pro 11 landscape"]`, `ipad-doc` with `devices["iPad Pro 11"]`, WebKit browser.
  - Flow tests run on `ipad-ngang`; layout and screenshot tests on both.
- [ ] Use Playwright's fake clock (`page.clock.install()` before opening the page, then `page.clock.fastForward(...)` or `runFor(...)`) to move time; never wait in real time.
- [ ] Drive the mock through `window.__posMock` when precision matters; use `?demo=` for the predefined scenario tests.
- [ ] Required tests (at least one test per row):

| # | Test | Expected |
|---|---|---|
| 1 | `demo`, Vietnamese, Nhóm Bạn, 3 people, valid Zalo number, consent ticked | Idle shows "Đang chờ: 2 nhóm, khoảng 15 phút"; screen 4 shows the QR, "MÃ THỬ", "99.000đ"; after 8 seconds screen 5 shows a queue number, a 6-digit PIN, the masked Zalo line; after 30 more seconds back to Idle |
| 2 | Học Sinh package | Skips screen 3; the step bar has no "Zalo"; the order sends `zaloPhone: null` |
| 3 | English from the start; switching language midway | English copy, "39,000 VND"; switching keeps the package and group size |
| 4 | Skip Zalo | Screen 5 has no Zalo line |
| 5 | Invalid number (`0212345678`); valid number without consent | "Tiếp tục" does nothing; the invalid-number message shows |
| 6 | Group size | 8 number buttons; switching packages keeps or clears the choice per the rule |
| 7 | Abandon screen 2 | The reminder shows at 60 seconds; "Tôi vẫn đang chọn" stays; next time, 75 seconds without touch returns to Idle |
| 8 | `expire` | No reminder before 20 seconds; 4b after 20 seconds; "Tạo mã mới" shows a new QR and restarts the countdown; 60 idle seconds in 4b returns to Idle |
| 9 | `cash` | "Trả tiền mặt ở quầy" shows side screen A with the order code; 10 seconds later screen 5 |
| 10 | `cash-late` | Side screen A returns to Idle after 30 seconds |
| 11 | `late` | 4b, then screen 5 |
| 12 | `late-counter` | Side screen B, late-payment sentence |
| 13 | `wrong` | Side screen B, wrong-amount sentence |
| 14 | `duplicate` | Screen 5 unchanged, no errors |
| 15 | `bank-off` | Screen 4 has only the cash button, no QR |
| 16 | `bank-drop` | The QR disappears after 5 seconds; the sentence with the order code shows |
| 17 | `hub-down` | Side screen C; back to Idle after 30 seconds |
| 18 | Server lost on screen 4 (`__posMock.hub(false)`) | "Đang mất kết nối" strip, QR still shown; after 60 seconds side screen C with the order code; `hub(true)` recovers to screen 4 |
| 19 | `stream-down` | Payment still reaches screen 5 within 8 + 3 seconds |
| 20 | `reset` | From screen 2 back to Idle |
| 21 | `staff-cancel` | Side screen B, staff-cancel sentence |
| 22 | `unauthorized` | Side screen C, not-authorized sentence |
| 23 | Reload on screen 4 (`slow`) | Back on screen 4, same order code, countdown continues |
| 24 | Reload within 30 seconds after the ticket; and after 30 seconds | First: screen 5 with the remaining seconds; second: Idle |
| 25 | Status reports | Walking through every screen, `__posMock.heartbeats()` has the right screen names at most 5 seconds apart |
| 26 | Kiosk | No text `input`, no `textarea`, no `http` links; the viewport meta has `user-scalable=no` |
| 27 | Layout, both orientations | On every screen: no horizontal or vertical scrolling (the page is not taller than the viewport); every button fully inside the viewport, also with the demo banner; the banner covers no button; main buttons at least 64px tall; every piece of customer-facing text at least 20px (except the demo banner, the mock QR overlay and the simulation panel) |
| 28 | Screenshots | Wait until the screen has changed before capturing. Capture every screen and sub-state, both languages, both orientations, into `test-results/screens/` for the report |
| 29 | Same as roomio | Open roomio's showcase next to the ticket page (run roomio if possible, otherwise build roomio's CSS with the exact Tailwind version). For primary button, white button, card, blue card, tab, segmented control, window chrome: read `getComputedStyle` (background, text color, border, radius, shadow, font, weight, motion) in the normal, touching, bouncing and hover states. Build a comparison table; every row must match except font size and height; capture the same button and card from both sides next to each other |

**Check:** `npm run e2e` passes.

**Commit:** "Browser tests for the ticket page".

## Phase 9. Size, README, handover

- [ ] `scripts/check-size.mjs`:
  - Build the real version with `VITE_POS_API=/api/payment/pos` into a separate folder.
  - Measure the gzip size of the JS and CSS that `index.html` loads initially.
  - Fail if JS is over 100KB or CSS over 15KB, or if the real build still contains the string `MAU THU` (mock code leaked in).
  - Print the sizes for the README.
- [ ] The page's `README.md` (Vietnamese) and `README.en.md` (English), matching section by section, in the style of the upload page README:
  - What the page does (a few lines).
  - Try it: `npm install`, `npm run dev`, open `http://localhost:5173/?demo=demo&panel=1`.
  - Try it on a real iPad: Mac and iPad on the same network, run `npm run dev`, open `http://<Mac IP address>:5173/?demo=demo&panel=1` on the iPad.
  - The scenario table (copy plan section 9).
  - API contract: link to `shared-contracts/api/pos.md` and `pos.en.md`.
  - Door iPad setup: the steps of plan section 10.
  - Temporary numbers and copy: in `src/config.ts` and `src/i18n.ts`, waiting for the PO (link to plan section 13).
  - React, Vite, TypeScript, Playwright versions used; measured sizes.
  - What the back end and staff board must match: link to plan section 12.
- [ ] Write the handover report in English (in your final message, no new file) using the template below.

**Final check:** `npm run check` and `npm run e2e` pass on a clean install (delete `node_modules`, reinstall).

**Commit:** "Ticket page README, size budget and handover".

---

## Definition of done

- [ ] Every box in phases 0 to 9 is ticked.
- [ ] `npm run check` and `npm run e2e` pass.
- [ ] All 5 main screens, 3 side screens, the reminder; both languages; both iPad orientations.
- [ ] All 19 mock scenarios of plan section 9 and the simulation panel.
- [ ] The UI matches roomio, with the comparison table from test 29 (only font size and height differ).
- [ ] No emoji, no icons; all copy in `i18n.ts`; all temporary numbers in `config.ts`.
- [ ] Every screen fits one iPad screen in both orientations, no scrolling.
- [ ] The real build contains no mock code and meets the size budget.
- [ ] The contract and the 5 packages live in `shared-contracts`, the mock reads from there, contract tests pass.
- [ ] No folder touched outside `shared-contracts/` and `web/customer-portal/pos/`.

## Handover report template

```
Ticket page: done / not done

Done:
- ...

Try it:
- npm install && npm run dev, open http://localhost:5173/?demo=demo&panel=1

Check results:
- npm run check: pass (... tests)
- npm run e2e: pass (... tests, browser: WebKit / Chromium)
- Size: JS ... KB, CSS ... KB (gzip)

Screenshots: test-results/screens/ (attached)

Same as roomio:
- Copied from which roomio files: ...
- Comparison table (test 29): ...
- Side-by-side captures: ...

Differences from the plan, and why:
- ...

Questions for the PO (where the plan is silent, and what was done for now):
- ...
```
