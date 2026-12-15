import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const POS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST_DIR = path.join(POS_ROOT, "dist");
const FIXTURE_HTML = path.join(DIST_DIR, "roomio-e2e-fixture.html");
const TMP_REF_DIR = path.join(POS_ROOT, ".roomio-e2e-ref-cache");
const REF_CSS = path.join(TMP_REF_DIR, "roomio-ref.css");
const REF_INPUT = path.join(TMP_REF_DIR, "ref-input.css");
const REF_LAYOUT_STRIPPED = path.join(TMP_REF_DIR, "roomio-layout.stripped.css");

const TAILWIND_CLI = path.join(POS_ROOT, "node_modules/@tailwindcss/cli/dist/index.mjs");
const DEFAULT_POS_BASE_URL = "http://127.0.0.1:4173";

export const ROOMIO_SHOWCASE_URL = "http://127.0.0.1:5174/showcase";

export type RoomioReferenceSource = "showcase" | "dist-fixture";

let cachedSource: RoomioReferenceSource | undefined;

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

function materializeStrippedRoomioLayout(): void {
  const src = readFileSync(roomioLayoutCssPath(), "utf8");
  const stripped = src.replace(/^@import\s+['"]tailwindcss['"]\s*;\s*\n?/m, "");
  writeFileSync(REF_LAYOUT_STRIPPED, stripped, "utf8");
}

function writeRefInputCss(): void {
  materializeStrippedRoomioLayout();
  const content = `@import "tailwindcss";\n@import "${REF_LAYOUT_STRIPPED.replace(/\\/g, "/")}";\n`;
  writeFileSync(REF_INPUT, content, "utf8");
}

/** Biên dịch layout roomio (kiểm tra ROOMIO_DIR + cache CLI). */
function buildReferenceCss(): void {
  if (!existsSync(TAILWIND_CLI)) {
    throw new Error(
      "Thiếu @tailwindcss/cli trong node_modules — chạy npm install trong thư mục pos.",
    );
  }
  mkdirSync(TMP_REF_DIR, { recursive: true });
  writeRefInputCss();
  execFileSync(
    process.execPath,
    [TAILWIND_CLI, "-i", REF_INPUT, "-o", REF_CSS],
    {
      cwd: POS_ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        NODE_PATH: path.join(POS_ROOT, "node_modules"),
      },
      stdio: "pipe",
    },
  );
}

function readDistStylesheetHref(): string {
  const indexPath = path.join(DIST_DIR, "index.html");
  if (!existsSync(indexPath)) {
    throw new Error("Thiếu dist/index.html — chạy npm run build trước e2e.");
  }
  const html = readFileSync(indexPath, "utf8");
  const m = html.match(/href="(\.?\/assets\/index-[^"?]+\.css)"/);
  if (!m) throw new Error("Không tìm thấy link CSS trong dist/index.html");
  return m[1]!.replace(/^\.\//, "");
}

function fixtureHtml(cssHref: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="./${cssHref.replace(/^\.\//, "")}" />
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

function writeDistFixtureFile(): string {
  buildReferenceCss();
  const cssHref = readDistStylesheetHref();
  mkdirSync(DIST_DIR, { recursive: true });
  writeFileSync(FIXTURE_HTML, fixtureHtml(cssHref), "utf8");
  return cssHref;
}

async function showcaseReachable(): Promise<boolean> {
  try {
    const res = await fetch(ROOMIO_SHOWCASE_URL, { signal: AbortSignal.timeout(3_000) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function resolveRoomioReferenceSource(): Promise<RoomioReferenceSource> {
  if (cachedSource) return cachedSource;
  if (await showcaseReachable()) {
    cachedSource = "showcase";
    return cachedSource;
  }
  writeDistFixtureFile();
  cachedSource = "dist-fixture";
  return cachedSource;
}

export async function openRoomioReferencePage(
  page: Page,
  posBaseUrl = DEFAULT_POS_BASE_URL,
): Promise<RoomioReferenceSource> {
  const base = posBaseUrl.replace(/\/$/, "");
  const source = await resolveRoomioReferenceSource();
  if (source === "showcase") {
    await page.goto(ROOMIO_SHOWCASE_URL);
    await page.locator("#button .roomio-button").first().waitFor();
    return source;
  }
  writeDistFixtureFile();
  await page.goto(`${base}/roomio-e2e-fixture.html`);
  await page.locator("#button .roomio-button").first().waitFor();
  return source;
}

export function describeReferenceCapture(source: RoomioReferenceSource): string {
  if (source === "showcase") {
    return `roomio vite /showcase tại ${ROOMIO_SHOWCASE_URL}`;
  }
  return `@tailwindcss/cli 4.3.3 (${roomioLayoutCssPath()} → ${REF_CSS}); fixture HTTP ${FIXTURE_HTML}`;
}

export function readReferenceMeta(): { cssBytes: number; fixtureExists: boolean } {
  return {
    cssBytes: existsSync(REF_CSS) ? readFileSync(REF_CSS).length : 0,
    fixtureExists: existsSync(FIXTURE_HTML),
  };
}