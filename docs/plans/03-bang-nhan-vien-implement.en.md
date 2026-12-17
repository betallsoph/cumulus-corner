# Implementation steps: Staff board, part 1 (ticket orders and the door iPad)

This file is for the agent writing the code. Follow the phases in order; tick every box of a phase before moving to the next one.

- Plan (what and why): [`03-bang-nhan-vien.en.md`](03-bang-nhan-vien.en.md). This file only says how. If the two files disagree, follow the plan and note the difference in the report.
- Vietnamese version: [`03-bang-nhan-vien-implement.md`](03-bang-nhan-vien-implement.md) and [`03-bang-nhan-vien.md`](03-bang-nhan-vien.md). The two versions match section by section; whenever one changes, change the other in the same commit. If they ever disagree, the Vietnamese version wins (proposed).
- Source of every decision: `docs/cumulus-plan-context-global.docx` (Vietnamese).
- The ticket page (`web/customer-portal/pos/`) is the model: same tools, same folder layout, same way of building the contract, the mock server, the live channel reader and the tests. When this file says "like the ticket page", open the matching file there and follow it.

---

## Rules for the agent

1. **Do not invent features.** Build only what the plan says. Where the plan is silent, pick the simplest option and list it as a question in the handover report.
2. **Do not change anything marked "Decided".** Implement "Proposed" items as proposed, but every number goes in `src/config.ts` and every piece of copy in `src/copy.ts`.
3. **No emoji, no icons** anywhere (docx 13.7), arrows and check marks drawn as graphics included. Text only.
4. **No hard-coded text in the UI**; everything staff see comes from `src/copy.ts`.
5. **Do not edit** anything under `docs/`, any `.docx`, the ticket page, the upload page, or any folder other than `shared-contracts/` and `web/staff-portal/`. The roomio repo is read-only.
6. **Libraries:** only the packages listed in phase 2. If you need another one, stop and write the reason in the report.
7. **Git:** work on branch `staff-board`. Create it from `origin/main` (since 17/12 main contains `shared-contracts/` and the ticket page). One commit per phase, English messages. Push `staff-board` after every phase (normal push, never force). Do not merge into any branch.
8. **After every phase from phase 2 on, `npm run check` must pass.** Fix failures; never skip, loosen or delete tests.
9. **Language:** code, comments, names, test titles, commit messages and the report are in English. The README and the contract documents have two versions: the base file name is Vietnamese, the `.en.md` file is English, matching section by section, each starting with a link to the other. Staff-facing copy is Vietnamese only, in `src/copy.ts`.
10. **Never put a PIN** in lists, the live channel, browser storage, logs or test snapshots. It exists only inside a `Handover` while the handover dialog is open.

## Tools

- Node 22.12 or newer, npm.
- Test browser: Playwright with Chromium (the counter PC runs Chrome or Edge, both Chromium).

## Folder tree when done

```
shared-contracts/
├── README.md, README.en.md      add the staff files to the list
├── api/
│   ├── staff.md                 (new) staff API contract, Vietnamese
│   ├── staff.en.md              (new) English version
│   └── staff.openapi.yaml       (new) Swagger version, OpenAPI 3.1, English
└── schemas/
    └── staff.schema.json        (new) StaffStatus, StaffOrder, Payment, HistoryEntry, Handover, DeviceStatus, NoteRequest, ManualTicketRequest

web/staff-portal/
├── docs/README.md               (already exists, empty; leave it)
├── README.md                    Vietnamese
├── README.en.md                 English
├── .env.example
├── index.html
├── package.json, package-lock.json
├── playwright.config.ts
├── tsconfig*.json
├── vite.config.ts
├── public/
│   ├── fonts/GoogleSansOTF/     copied from the ticket page
│   └── robots.txt
├── scripts/
│   └── check-size.mjs
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── config.ts                every temporary number (plan section 11)
│   ├── copy.ts                  all staff-facing copy, Vietnamese
│   ├── format.ts                money, time, waited-for, PIN grouping
│   ├── clock.ts                 server time offset
│   ├── storage.ts               staff.deviceKey only
│   ├── orders.ts                status labels, groups, sorting, which actions are valid
│   ├── shortcuts.ts             keyboard shortcuts
│   ├── api/
│   │   ├── types.ts
│   │   ├── errors.ts
│   │   ├── client.ts
│   │   ├── sse.ts
│   │   ├── index.ts             picks real or mock
│   │   └── mock/
│   │       ├── server.ts
│   │       ├── scenarios.ts
│   │       ├── seed.ts          builds a realistic day of orders
│   │       └── Panel.tsx        simulation panel (&panel=1)
│   ├── state/
│   │   └── useBoard.ts          orders, devices, status, connection; live channel + polling fallback
│   ├── components/              TopBar, NeedsActionColumn, OrdersTable, StatusFilters, DeviceColumn, OrderDetail, ConfirmDialog, HandoverDialog, ManualTicketDialog, StatusLabel, MockBanner
│   └── styles/
│       ├── roomio-layout.css    byte-identical copy of the ticket page file
│       └── global.css
├── tests/
│   ├── unit/
│   ├── contract/
│   └── integration/
└── e2e/
```

---

## Phase 0. Read first

- [ ] Read all of `docs/plans/03-bang-nhan-vien.en.md`.
- [ ] Read section 12 of `docs/plans/02-trang-mua-ve.en.md` and the ticket page contract `shared-contracts/api/pos.en.md`.
- [ ] Skim the ticket page code you will mirror: `src/api/` (client, sse, mock), `src/config.ts`, `src/format.ts`, `src/clock.ts`, `src/useDocumentTapFeedback.ts`, `src/tap-target.ts`, `src/styles/`, `tests/contract/`, `playwright.config.ts`, `scripts/check-size.mjs`.
- [ ] Create branch `staff-board` (rule 7).

**Done when:** you can explain the three columns, the 7 actions, the status table in plan section 5 and the scenario list.

## Phase 1. Contract in shared-contracts

- [ ] `shared-contracts/schemas/staff.schema.json`: every type in plan section 8.2, JSON Schema 2020-12, `$id` `staff.schema.json`, `additionalProperties: false`. Reuse `pos.schema.json` (`PosStatus`, `OrderStatus`, `Screen`, `ErrorBody`) and `common.schema.json` (`Lang`) with `$ref`. Time fields `"format": "date-time"`. `Handover.pin` matches `^[0-9]{6}$`. `StaffOrder` has **no** `pin` anywhere. `NoteRequest.note` has `minLength: 1` and `maxLength: 200`.
- [ ] `shared-contracts/api/staff.md` (Vietnamese, from section 8 of the Vietnamese plan) and `staff.en.md` (English, from section 8 of the English plan), header line "Proposed version, to be decided when building api-gateway and payment", each starting with a link to the other.
- [ ] `shared-contracts/api/staff.openapi.yaml`: OpenAPI 3.1, English, `$ref` to the schema files, no copied types. Include the 409 `invalid_state` responses.
- [ ] `shared-contracts/README.md` and `README.en.md`: list the new files.

**Check:** every JSON and YAML file parses.

**Commit:** "Add staff board API contract to shared-contracts".

## Phase 2. Project scaffold

- [ ] In `web/staff-portal/` create a Vite React TypeScript project in place (keep the existing `docs/README.md`). Remove the template leftovers.
- [ ] `package.json`: `"name": "@cumulus-corner/staff-board"`, `"private": true`, `"description": "Staff board at the shop counter"`, `"engines": { "node": ">=22.12.0" }`. Scripts like the ticket page: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `size`, `e2e`, `check`.
- [ ] Allowed packages:
  - Runtime: `react`, `react-dom`.
  - Dev: `vite`, `@vitejs/plugin-react`, `typescript`, the template's ESLint, `vitest`, `ajv`, `ajv-formats`, `@playwright/test`, `yaml` (to read the OpenAPI file in tests).
  - UI: `tailwindcss` and `@tailwindcss/vite` at exactly `4.3.3` (no caret), like the ticket page.
  - Not allowed: router, state management, i18n, UI component, table, date or icon libraries.
- [ ] `vite.config.ts`: `base: "./"`, `server.host: true`, `server.port: 5174` (the ticket page uses 5173).
- [ ] `tsconfig`: `strict` on, JSON imports allowed.
- [ ] `index.html`: `<html lang="vi">`, `<title>Bảng nhân viên · Cumulus Corner</title>`, `<meta name="robots" content="noindex">`. No viewport zoom lock (this is a desktop page).
- [ ] `public/robots.txt`: disallow everything. Copy `public/fonts/GoogleSansOTF/` from the ticket page.
- [ ] `.env.example`: comment "Staff API base address via api-gateway (not built yet). Leave empty to run on mock data." and `VITE_STAFF_API=`.
- [ ] `src/styles/roomio-layout.css`: a byte-identical copy of `web/customer-portal/pos/src/styles/roomio-layout.css`. Copy `useDocumentTapFeedback.ts` and `tap-target.ts` from the ticket page unchanged. Add a unit test that fails if any of these three files differs from the ticket page copy (they stay in sync until a shared UI package exists, docx 13.1).
- [ ] `scripts/check-size.mjs`, temporary: print sizes only.

**Check:** `npm install`, `npm run dev` opens on port 5174, `npm run check` passes.

**Commit:** "Scaffold the staff board (Vite, React, TypeScript, roomio styles)".

## Phase 3. Foundations without UI

Every file comes with tests in `tests/unit/`.

- [ ] `src/config.ts`: exactly plan section 11, one English comment per value saying "proposed, not decided".
- [ ] `src/copy.ts`: every label and sentence quoted in the plan (sections 4 to 8), Vietnamese. Test: no empty strings, no emoji (`\p{Extended_Pictographic}`).
- [ ] `src/format.ts`: `money(vnd)` (`99000` gives `99.000đ`), `clockTime(iso)` (24-hour, `Asia/Ho_Chi_Minh`), `clockTimeSeconds(iso)`, `waitedFor(fromIso, nowMs)` ("3 phút", "1 giờ 5 phút"), `pinGrouped(pin)` (`482 913`).
- [ ] `src/clock.ts`: server time offset from `StaffStatus.serverTime`, like the ticket page.
- [ ] `src/storage.ts`: read `staff.deviceKey`; storage errors count as empty. Nothing else is stored.
- [ ] `src/orders.ts`, pure functions:
  - `statusLabel(status)` from plan section 5.
  - `statusGroup(status)`: needs action / done / ended / error, for the label colors in plan section 10.
  - `validActions(order)`: exactly the "Main action" and "Other actions" columns of plan section 5 plus the "Allowed on" column of section 6. Test every status, with and without a ticket.
  - `needsActionSort(orders)`: oldest `createdAt` first. `todaySort(orders)`: newest first.
  - `filterOrders(orders, status | "all", query)`: the query matches the order code case-insensitively, ignoring spaces.
  - `reasonText(order)` for the needs-action cards.

**Check:** `npm run check` passes.

**Commit:** "Staff board foundations: config, copy, formatting, order rules".

## Phase 4. Server layer

- [ ] `src/api/types.ts`: the types of plan section 8.2, matching `staff.schema.json`.
- [ ] `src/api/errors.ts`: map HTTP status and `error.code` to the cases of plan section 8.1.
- [ ] `src/api/client.ts`: every route of plan section 8.3; `Authorization: Device <key>` when a key exists; base address from `VITE_STAFF_API`.
- [ ] `src/api/sse.ts`: live channel reader with `fetch`, like the ticket page; events `order`, `device`, `status`, `catalog`, and `: ping`; silence and reconnect rules of plan section 8.4 using `src/config.ts`.
- [ ] `src/api/mock/seed.ts`: builds a realistic day for a scenario: order codes like `D417`, shop `DL01`, packages from `shared-contracts/data/packages.json`, amounts equal to package prices except wrong-amount orders, `payments` consistent with each status, history entries in time order, masked Zalo numbers, about a third of orders with no Zalo number.
- [ ] `src/api/mock/server.ts`: implements every route and the live channel in memory, with the needs-action rules of plan section 5, the 409 rules of section 8.3, issuing tickets (`A001`, `A002`... queue numbers, random 6-digit PINs), recording history, the iPad heartbeat simulation (screens change over time; offline after `mockDeviceOfflineSec`), and `reset` handling (`resetPending` until the simulated iPad "receives" it, then its screen becomes `idle`). Uses `setTimeout` so tests can drive it with a fake clock.
- [ ] `src/api/mock/scenarios.ts`: all 11 scenarios of plan section 9.
- [ ] `src/api/index.ts`: real client when `VITE_STAFF_API` is set, otherwise the mock with `?demo=`. The real build must not contain mock code (dynamic import or build-time switch, like the ticket page).
- [ ] `src/state/useBoard.ts`: loads status, catalog, orders and devices; applies live events; falls back to polling every `pollWhileDisconnectedSec` while the channel is down; exposes connection state and last update time.
- [ ] Tests:
  - `tests/contract/`: every mock response and every live event validates against `staff.schema.json`; every route in `staff.md` exists in `staff.openapi.yaml` and the other way round; every `$ref` resolves; no response or event anywhere contains a field named `pin` except `Handover`.
  - `tests/integration/`: the client against a fake `fetch`: headers, every error case of plan section 8.1, SSE parsing, reconnect and silence timing with a fake clock.
  - Unit tests for the mock: each scenario produces the stated situation; each action moves the order as plan section 6 says; 409 cases.

**Check:** `npm run check` passes.

**Commit:** "Staff board server layer: API client, live channel, mock server and scenarios".

## Phase 5. UI

Follow plan sections 4, 6, 7 and 10. Use roomio classes from `roomio-layout.css` (buttons, white buttons, cards, tabs for the status filters, windows for the dialogs, label style for statuses). roomio sizes, body text at least 16px.

- [ ] `TopBar`: shop, bank, queue, server clock (ticks every second from `clock.ts`), connection line, "Tạo vé tay".
- [ ] `NeedsActionColumn`: cards per plan section 4 item 1; wait time turns red after `waitingWarnMin`; keyboard selection.
- [ ] `OrdersTable` + `StatusFilters`: plan section 4 item 2; counts per status; search box.
- [ ] `DeviceColumn`: plan section 4 item 3 and section 7; "Đã gửi lệnh, chờ iPad nhận" while `resetPending`.
- [ ] `OrderDetail`: plan section 6 detail panel.
- [ ] `ConfirmDialog`: one component for every action; note box when the action needs one (the confirm button stays disabled until the note is filled); shows API errors inside the dialog (plan section 8.1).
- [ ] `HandoverDialog`: plan section 6; PIN grouped; clears the PIN from memory when closed.
- [ ] `ManualTicketDialog`: plan section 6; package buttons in the ticket page tier colors (reuse the tier-to-class map idea from the ticket page `src/packageTier.ts`, copied).
- [ ] `MockBanner`: "Đang chạy thử bằng dữ liệu giả" while on mock data, like the ticket page.
- [ ] `shortcuts.ts`: plan section 4 shortcuts; ignored while focus is in an input or textarea.
- [ ] 401 covers the whole board with the sentence of plan section 8.1.

**Check:** `npm run check` passes; open `http://localhost:5174/?demo=demo&panel=1` and try every action by hand.

**Commit:** "Staff board UI: needs-action column, today's orders, door iPads, dialogs".

## Phase 6. Browser tests

Chromium, three projects: `desk-2560` (2560×1440), `desk-2048` (2048×1152), `desk-1920` (1920×1080). Use the page clock to fast-forward time.

- [ ] 1. `demo` loads: top bar shows shop, bank, queue, a ticking clock; the three columns are filled.
- [ ] 2. Needs action: in `rush`, every needs-action reason shows as a card, oldest first; the column scrolls inside itself; the page has no horizontal scrollbar.
- [ ] 3. Đã thu: confirm, handover dialog with queue number and grouped PIN, the order becomes "Đã trả" and leaves the needs-action column; closing the dialog removes the PIN from the DOM.
- [ ] 4. `conflict`: Đã thu gets 409, the dialog shows the conflict sentence, the order reloads.
- [ ] 5. Cấp vé on a late payment and on a wrong amount: confirm stays disabled until a note is typed; handover dialog; order history shows the note.
- [ ] 6. Đã xử lý on a duplicate: note required; card leaves the column; order stays "Chuyển trùng".
- [ ] 7. Hủy: allowed only where plan section 6 says; note required; order becomes "Đã hủy".
- [ ] 8. Hiện mã PIN: handover dialog; history gains "pin_revealed".
- [ ] 9. Tạo vé tay: pick package and group size, amount equals the package price and cannot be edited; handover dialog; the new order appears with source manual.
- [ ] 10. Search: typing `d 417` finds `D417`; filters show the right counts and rows.
- [ ] 11. iPad: card shows screen and order code; in `ipad-offline` it turns "Mất kết nối" after 15 seconds and back to "Đang chạy" later; "Đưa iPad về màn chờ" asks first, shows pending, then the iPad screen becomes "Màn chờ".
- [ ] 12. `two-ipads`: two cards, reset only affects the chosen one.
- [ ] 13. `bank-off`: the top bar shows the bank sentence in red.
- [ ] 14. `stream-down`: a new order from the panel still appears within `pollWhileDisconnectedSec`; the top bar shows the disconnection line.
- [ ] 15. `hub-down`: actions show "Chưa làm được, thử lại"; the board recovers when the server is back.
- [ ] 16. `unauthorized`: the whole board is covered with the 401 sentence.
- [ ] 17. `zalo-fail`: the order row shows "Gửi Zalo lỗi".
- [ ] 18. Keyboard: `/` focuses search; `N` opens the manual ticket; arrows and Enter act on the selected card through the confirm dialog; `Esc` closes; shortcuts do nothing while typing.
- [ ] 19. Layout on all three sizes: nothing overlaps, no horizontal scrollbar, every button fully visible, body text at least 16px.
- [ ] 20. No emoji and no icons: no `svg` or `img` inside buttons, labels or cards; every visible string comes from `copy.ts` (spot-check a list of strings).
- [ ] 21. PIN safety: after every flow above, `localStorage`, `sessionStorage` and the DOM (with no dialog open) contain no 6-digit PIN that was issued.
- [ ] 22. Screenshots for the report: each scenario at 2560×1440 and 2048×1152, saved under `test-results/screens/`.

**Check:** `npm run check` and `npm run e2e` pass.

**Commit:** "Staff board browser tests".

## Phase 7. Size, README, handover

- [ ] `scripts/check-size.mjs`: build the real version with `VITE_STAFF_API=/api/payment/staff` into a separate folder; fail if the initial JS is over 120KB or CSS over 20KB gzip, or if the real build contains the mock banner text; print sizes.
- [ ] `README.md` (Vietnamese) and `README.en.md` (English), matching, in the style of the ticket page README: what the board does (part 1), try it (`npm install`, `npm run dev`, open `http://localhost:5174/?demo=demo&panel=1`), the scenario table, keyboard shortcuts, link to the contract, where the temporary numbers and copy live, versions used, measured sizes, link to plan section 12 and 13.
- [ ] Handover report in English in your final message, using the template below.

**Final check:** `npm run check` and `npm run e2e` pass on a clean install.

**Commit:** "Staff board README, size budget and handover".

---

## Definition of done

- [ ] Every box in phases 0 to 7 is ticked.
- [ ] `npm run check` and `npm run e2e` pass.
- [ ] The three columns, all 7 actions, the detail panel and the three dialogs work on mock data.
- [ ] All 11 scenarios and the simulation panel work.
- [ ] No PIN outside a `Handover` (test 21).
- [ ] No emoji, no icons; all copy in `copy.ts`; all temporary numbers in `config.ts`.
- [ ] The contract lives in `shared-contracts`; contract tests pass.
- [ ] `roomio-layout.css`, `useDocumentTapFeedback.ts` and `tap-target.ts` are identical to the ticket page copies.
- [ ] No folder touched outside `shared-contracts/` and `web/staff-portal/`.

## Handover report template

```
Staff board part 1: done / not done

Done:
- ...

Try it:
- cd web/staff-portal && npm install && npm run dev, open http://localhost:5174/?demo=demo&panel=1

Check results:
- npm run check: pass (... tests)
- npm run e2e: pass (... tests, 3 window sizes)
- Size: JS ... KB, CSS ... KB (gzip)

Screenshots: test-results/screens/ (attached)

Differences from the plan, and why:
- ...

Questions for the PO (where the plan is silent, and what was done for now):
- ...

git log origin/staff-board --oneline -10
```
