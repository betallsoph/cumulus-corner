import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const ROOMIO_ROOT = "/Users/antt/Desktop/xxx/roomio";
const ROOMIO_LAYOUT = path.join(ROOMIO_ROOT, "apps/web/src/routes/layout.css");
const TMP_REF_DIR = "/tmp/roomio-pos-e2e-ref";
const REF_CSS = path.join(TMP_REF_DIR, "roomio-ref.css");
const REF_HTML = path.join(TMP_REF_DIR, "fixture.html");

const POS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const REF_INPUT = path.join(POS_ROOT, "e2e/fixtures/roomio-ref-input.css");

const NODE_BIN =
  "/Users/antt/Library/Application Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/share/cursor-agent/versions/2026.12.10-bbb5732/node";

const NPM_CLI =
  "/Users/antt/Library/Application Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/share/cursor-agent/versions/lib/node_modules/npm/bin/npm-cli.js";

export type RoomioReferenceSource = "showcase" | "tmp-css";

let cachedSource: RoomioReferenceSource | undefined;

/** Trang showcase roomio — thử 5174 (vite trực tiếp). */
export const ROOMIO_SHOWCASE_URL = "http://127.0.0.1:5174/showcase";

function buildReferenceCss(): void {
  mkdirSync(TMP_REF_DIR, { recursive: true });
  execFileSync(
    NODE_BIN,
    [
      NPM_CLI,
      "exec",
      "--yes",
      "--package=@tailwindcss/cli@4.3.3",
      "--",
      "tailwindcss",
      "-i",
      REF_INPUT,
      "-o",
      REF_CSS,
    ],
    {
      cwd: POS_ROOT,
      env: { ...process.env, NODE_ENV: "production" },
      stdio: "pipe",
    },
  );
}

function fixtureHtml(cssHref: string, extraFixture?: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="${cssHref}" />
  <style>
    body { margin: 0; min-height: 100vh; }
    .fixture-pad { padding: 24px; }
  </style>
</head>
<body class="bg-white text-black">
  <div class="fixture-pad">
    <section id="button">
      <button type="button" class="roomio-button bg-blue-200">primary</button>
      <button type="button" class="roomio-button-white">white</button>
    </section>
    <section id="card">
      <button type="button" class="roomio-card p-5">card</button>
      <button type="button" class="roomio-blue-card p-5">blue</button>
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
      <button type="button" class="roomio-button-white pos-keypad" data-specimen="keypad-key" style="min-width:64px;min-height:64px">5</button>
      <span data-specimen="badge" class="text-sm font-black text-blue-600">VIP</span>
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
    ${extraFixture ?? ""}
  </div>
</body>
</html>`;
}

function writeFixtureFile(): void {
  buildReferenceCss();
  const html = fixtureHtml(`file://${REF_CSS}`);
  writeFileSync(REF_HTML, html, "utf8");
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
  writeFixtureFile();
  cachedSource = "tmp-css";
  return cachedSource;
}

export async function openRoomioReferencePage(page: Page): Promise<RoomioReferenceSource> {
  const source = await resolveRoomioReferenceSource();
  if (source === "showcase") {
    await page.goto(ROOMIO_SHOWCASE_URL);
    await page.locator("#button .roomio-button").first().waitFor();
    return source;
  }
  writeFixtureFile();
  await page.goto(`file://${REF_HTML}`);
  await page.locator("#button .roomio-button").first().waitFor();
  return source;
}

/** Mở showcase hoặc fixture và trả mô tả cách lấy mẫu (báo cáo). */
export function describeReferenceCapture(source: RoomioReferenceSource): string {
  if (source === "showcase") {
    return `roomio vite /showcase tại ${ROOMIO_SHOWCASE_URL}`;
  }
  return `npx @tailwindcss/cli@4.3.3 (cwd ${POS_ROOT}, ${ROOMIO_LAYOUT} via ${REF_INPUT} → ${REF_CSS}), fixture ${REF_HTML}`;
}

export function readReferenceMeta(): { cssBytes: number; fixtureExists: boolean } {
  return {
    cssBytes: existsSync(REF_CSS) ? readFileSync(REF_CSS).length : 0,
    fixtureExists: existsSync(REF_HTML),
  };
}