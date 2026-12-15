import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { mkdirSync, writeFileSync, existsSync, readFileSync, copyFileSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const POS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST_DIR = path.join(POS_ROOT, "dist");
const FIXTURE_HTML = path.join(DIST_DIR, "roomio-e2e-fixture.html");
const DIST_REF_CSS = path.join(DIST_DIR, "roomio-e2e-ref.css");

const TAILWIND_CLI = path.join(POS_ROOT, "node_modules/@tailwindcss/cli/dist/index.mjs");
const POS_NODE_MODULES = path.join(POS_ROOT, "node_modules");
const DEFAULT_POS_BASE_URL = "http://127.0.0.1:4173";

export type RoomioReferenceSource = "dist-fixture";

let cachedTmpRefDir: string | undefined;
let cachedRefCssPath: string | undefined;

function expandRoomioDir(raw: string): string {
  if (raw === "~") return homedir();
  if (raw.startsWith("~/")) return path.join(homedir(), raw.slice(2));
  return raw;
}

export function resolveRoomioDir(): string {
  const raw = process.env.ROOMIO_DIR ?? "~/Desktop/xxx/roomio";
  return path.resolve(expandRoomioDir(raw));
}

export function roomioLayoutCssPath(): string {
  return path.join(resolveRoomioDir(), "apps/web/src/routes/layout.css");
}

export function isRoomioDirAvailable(): boolean {
  return existsSync(roomioLayoutCssPath());
}

export function roomioSkipReasonVi(): string | null {
  if (isRoomioDirAvailable()) return null;
  return `Bỏ qua bài 29: không tìm thấy roomio tại ROOMIO_DIR=${resolveRoomioDir()} (thiếu ${roomioLayoutCssPath()}).`;
}

function ensureTmpRefDir(): string {
  if (cachedTmpRefDir) return cachedTmpRefDir;
  cachedTmpRefDir = mkdtempSync(path.join(tmpdir(), "roomio-e2e-ref-"));
  return cachedTmpRefDir;
}

function tailwindResolveEnv(): NodeJS.ProcessEnv {
  const sep = path.delimiter;
  const nodePath = [POS_NODE_MODULES, process.env.NODE_PATH].filter(Boolean).join(sep);
  return {
    ...process.env,
    NODE_ENV: "production",
    NODE_PATH: nodePath,
  };
}

/** Biên dịch layout roomio (ROOMIO_DIR → CSS tạm, không ghi cache trong repo). */
function buildReferenceCss(): string {
  if (!existsSync(TAILWIND_CLI)) {
    throw new Error(
      "Thiếu @tailwindcss/cli trong node_modules — chạy npm install trong thư mục pos.",
    );
  }
  const tmpDir = ensureTmpRefDir();
  const refInput = path.join(tmpDir, "ref-input.css");
  const refCss = path.join(tmpDir, "roomio-ref.css");
  const layoutPath = roomioLayoutCssPath().replace(/\\/g, "/");
  writeFileSync(refInput, `@import "${layoutPath}";\n`, "utf8");

  execFileSync(process.execPath, [TAILWIND_CLI, "-i", refInput, "-o", refCss], {
    cwd: POS_ROOT,
    env: tailwindResolveEnv(),
    stdio: "pipe",
  });

  cachedRefCssPath = refCss;
  return refCss;
}

function fixtureHtml(): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="./roomio-e2e-ref.css" />
  <style>
    body { margin: 0; min-height: 100vh; }
    .fixture-pad { padding: 24px; }
    .pos-pkg-card { display: flex; flex-direction: column; align-items: stretch; width: 100%; min-height: 120px; padding: 14px 12px; text-align: left; cursor: pointer; }
  </style>
</head>
<body class="bg-white text-black pos-kiosk">
  <div class="fixture-pad">
    <section id="button">
      <button type="button" class="roomio-button">primary</button>
      <button type="button" class="roomio-button-white">white</button>
    </section>
    <section id="card">
      <button type="button" class="roomio-card pos-pkg-card p-5">card</button>
      <button type="button" class="roomio-card pos-pkg-card roomio-blue-card pos-pkg-card--selected p-5" data-specimen="blue-card" aria-pressed="true">blue</button>
    </section>
    <section id="tab">
      <div class="roomio-tabs" role="tablist">
        <button type="button" class="roomio-tab roomio-tab-active">active</button>
        <button type="button" class="roomio-tab">idle</button>
      </div>
      <div class="segmented-control segmented-control-2" role="tablist" style="max-width:360px;margin-top:16px">
        <div class="segmented-control-indicator segmented-control-indicator--ready" data-specimen="segmented-indicator" aria-hidden="true"></div>
        <button type="button" role="tab" aria-selected="true" class="segmented-control-option px-3 py-2 text-sm font-black">
          <span class="segmented-control-option-label">A</span>
        </button>
        <button type="button" role="tab" aria-selected="false" class="segmented-control-option px-3 py-2 text-sm font-black text-zinc-500">
          <span class="segmented-control-option-label">B</span>
        </button>
      </div>
    </section>
    <section id="chrome">
      <div class="roomio-window max-w-md">
        <div class="roomio-window-bar">
          <div class="roomio-window-dots"><span class="roomio-window-dot bg-red-200"></span></div>
        </div>
        <div class="p-4">body</div>
      </div>
    </section>
    <section>
      <button type="button" class="roomio-button-white pos-keypad pos-keypad__key" data-specimen="keypad-key" style="min-width:64px;min-height:64px">5</button>
      <span data-specimen="badge" class="text-sm font-black text-blue-600">Gợi ý của tiệm</span>
      <label
        data-specimen="consent"
        class="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-black bg-white px-3 py-2 text-sm font-bold shadow-secondary"
      >
        <input
          type="checkbox"
          class="h-4.5 w-4.5 cursor-pointer rounded border-2 border-black text-black focus:ring-blue-300"
        />
      </label>
    </section>
  </div>
</body>
</html>`;
}

function writeDistFixtureFile(): void {
  const refCss = buildReferenceCss();
  mkdirSync(DIST_DIR, { recursive: true });
  copyFileSync(refCss, DIST_REF_CSS);
  writeFileSync(FIXTURE_HTML, fixtureHtml(), "utf8");
}

export async function resolveRoomioReferenceSource(): Promise<RoomioReferenceSource> {
  writeDistFixtureFile();
  return "dist-fixture";
}

export async function openRoomioReferencePage(
  page: Page,
  posBaseUrl = DEFAULT_POS_BASE_URL,
): Promise<RoomioReferenceSource> {
  const base = posBaseUrl.replace(/\/$/, "");
  writeDistFixtureFile();
  await page.goto(`${base}/roomio-e2e-fixture.html`);
  await page.locator("#button .roomio-button").first().waitFor();
  return "dist-fixture";
}

export function describeReferenceCapture(source: RoomioReferenceSource): string {
  const cssPath = cachedRefCssPath ?? buildReferenceCss();
  return `${source}: @tailwindcss/cli 4.3.3 (${roomioLayoutCssPath()} → ${cssPath}); fixture HTTP ${FIXTURE_HTML} + ./roomio-e2e-ref.css`;
}

export function readReferenceMeta(): { cssBytes: number; fixtureExists: boolean } {
  const cssPath = cachedRefCssPath;
  return {
    cssBytes: cssPath && existsSync(cssPath) ? readFileSync(cssPath).length : 0,
    fixtureExists: existsSync(FIXTURE_HTML),
  };
}