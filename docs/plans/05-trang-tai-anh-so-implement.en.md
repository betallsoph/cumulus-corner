# Steps: Digital download page, first version

This file is for the coding agent. Work through the phases in order; tick every box of a phase before moving to the next.

- Plan (what and why): [`05-trang-tai-anh-so.en.md`](05-trang-tai-anh-so.en.md). This file only says how. If the two files disagree, follow the plan and note the difference in the report.
- Vietnamese version: [`05-trang-tai-anh-so-implement.md`](05-trang-tai-anh-so-implement.md) and [`05-trang-tai-anh-so.md`](05-trang-tai-anh-so.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Source of every decision: `docs/cumulus-plan-context-global.docx`.
- Model to follow: the upload page `web/customer-portal/upload/` and its contract `shared-contracts/api/upload.en.md`.

---

## Rules for the agent

1. **Do not invent features.** Only build what the plan says. Where the plan says nothing, pick the simplest option and write it down as a question in the report.
2. **Do not change anything marked "Decided".** Link lifetime and price come from the server, not hard-coded in the page.
3. **Do not edit** anything in `docs/` or any `.docx` file. Folders you may edit: `web/download-portal/` (new), `shared-contracts/` (this page's new contract, and the old path in `upload.md`, `upload.en.md`).
4. **Git**: work on branch `download-page`, created from `origin/main`. Do not push to `main`. Work only inside the repo folder; do not create repos, worktrees or copies anywhere else.
5. **Every phase must pass the page's checks**: `npm run check` (type check, unit tests, build, size). From phase 4, also `npm run e2e`.
6. **Do not skip, retry or loosen tests** to make them pass.
7. **Language**: code, comments, names, test names, commit messages and the report are in English. The README and contract docs have two versions: the base name is Vietnamese, the `.en.md` file is English, matching section by section.
8. **Page**: no emoji, no icons; no third-party code, external fonts or analytics.

## Tools

- Node 22.17 or newer. Install it first if the machine lacks it.
- Same SvelteKit, Svelte, Vite, TypeScript, vitest and Playwright versions as the upload page.
- Test browsers: `npx playwright install --with-deps chromium webkit`.

## Folder tree when done

```text
shared-contracts/
  api/download.md, download.en.md, download.openapi.yaml
  schemas/download.schema.json
web/download-portal/
  README.md, README.en.md
  package.json, vite.config.ts, tsconfig.json, vitest.config.ts
  playwright.config.ts, playwright.fake.config.ts
  scripts/ (sample image generator, size check, fake server)
  src/ (routes, lib: api, mock, i18n, date and money formatting)
  static/
  tests/ (unit tests, contract tests)
  e2e/ (browser tests)
```

## Phase 0. Read first

- [ ] Read the plan `05-trang-tai-anh-so.en.md`.
- [ ] Read the upload page and its contract, to follow the same patterns.

## Phase 1. Contract

- [ ] Write `download.schema.json` as the single source of the types: `DownloadSession`, `DownloadFile`, `UnlockPayment`, `UnlockStatus`.
- [ ] Write `download.md`, `download.en.md` and `download.openapi.yaml` with three routes: `GET /download-sessions/{code}`, `POST /download-sessions/{code}/unlock`, `GET /download-sessions/{code}/unlock/{paymentId}`, with error codes 404, 409, 429.
- [ ] State in the contract: every page open calls `GET` again for fresh links; storage must let the page fetch files (CORS).
- [ ] Fix `upload.md` and `upload.en.md`: the old path `src/scripts/api.ts` becomes `src/lib/api.ts`, in one commit.

## Phase 2. Page skeleton

- [ ] Create `web/download-portal/` the way the upload page is built: SvelteKit static build, `ssr = false`, every `/s/<code>` path serves the same page, the page reads the code from the URL. Dev port 4322.
- [ ] Call the API at `PUBLIC_DOWNLOAD_API`; empty means in-browser mock data.
- [ ] `noindex, nofollow` meta tag and `referrer` set to `no-referrer`.
- [ ] Vietnamese and English: default to the language the customer chose when buying the ticket if set, else the device language; a Vietnamese/English toggle; remember the choice.
- [ ] Size check: initial JavaScript at most 35 KB gzip.

## Phase 3. Screens and mock data

- [ ] All screens in section 6 of the plan: processing, ready, locked, expired, not found, too many tries, network error.
- [ ] Save button: if the phone has a file share sheet, fetch the file and open the share sheet; otherwise a normal download. If the fetch gets 403, refetch the session once and retry.
- [ ] Digital copy purchase: QR image with a hint to long-press and save it, transfer detail rows with copy buttons, ask the server every 3 seconds, unlock when paid.
- [ ] Dates in Vietnam time, money in Vietnamese format.
- [ ] Mock data with codes `ready`, `processing`, `locked`, `expired`, `toomany`, and `window.__downloadMock.pay()` for tests. Sample images made by a script, small.

## Phase 4. Fake server and tests

- [ ] Fake server that follows the contract (404, 409, 429, CORS), like the upload page's `playwright.fake.config.ts`.
- [ ] Unit tests and contract tests as in section 8 of the plan.
- [ ] Browser tests on iPhone Safari and Android Chrome, against both mock data and the fake server, as in section 8 of the plan.

## Phase 5. README and report

- [ ] `README.md` and `README.en.md`: how to run, mock codes, environment variable, build output, what the web host must do (serve the page for every `/s/*` path, send `X-Robots-Tag: noindex`, CORS on storage).
- [ ] Write the report file with the template below and push it as the last commit, containing only that file.

## Definition of done

- The download page's `npm run check` and `npm run e2e` pass, on both iPhone Safari and Android Chrome.
- The upload page's `npm run check` still passes.
- Nothing in `docs/` touched, nothing pushed to `main`.

## Handover report template

Run the block below from the repo root. It writes the raw output of the checks and the tested commit hash into the report file. Add a short "## What I changed" section at the end of the file, commit that file alone, and push branch `download-page`. In chat write only the tested commit hash and the report commit hash.

```bash
R=agent-reports/2026-12-19-download-page.md
mkdir -p agent-reports
run() { echo; echo "\$ $1"; (bash -c "$1") 2>&1; echo "[exit code $?]"; }
{
  echo "# Download page"; echo; echo "Tested commit: $(git rev-parse HEAD)"; echo; echo '~~~text'
  run 'node --version'
  run 'cd web/download-portal && npm ci && npm run check'
  run 'cd web/download-portal && npm run e2e'
  run 'cd web/customer-portal/upload && npm ci && npm run check'
  run 'git status --short'
  echo '~~~'
} > "$R"
```
