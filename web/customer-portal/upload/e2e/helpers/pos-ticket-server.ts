import { execSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const uploadRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const posRoot = path.resolve(uploadRoot, "..", "pos");
const previewPort = 4173;

export const POS_TICKET_BASE_URL = `http://127.0.0.1:${previewPort}`;

/** First unselected package card on the package screen (sorted by tier). */
export const TICKET_PACKAGE_CARD_SELECTOR =
  'button.pos-pkg-card.roomio-card[aria-pressed="false"]';

/** Primary button on the idle ticket screen. */
export const TICKET_PRIMARY_BUTTON_SELECTOR = ".pos-idle__starts .roomio-button";

let startPromise: Promise<void> | null = null;
let previewProc: ChildProcess | null = null;

async function waitForHttpOk(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      if (res.ok) return;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`POS ticket preview did not become ready at ${url}: ${String(lastErr)}`);
}

async function startPosTicketServer(): Promise<void> {
  try {
    await waitForHttpOk(`${POS_TICKET_BASE_URL}/`, 2_000);
    return;
  } catch {
    // not running yet
  }

  if (!existsSync(path.join(posRoot, "package.json"))) {
    throw new Error(`POS ticket page not found at ${posRoot}`);
  }
  if (!existsSync(path.join(posRoot, "node_modules"))) {
    execSync("npm ci", { cwd: posRoot, stdio: "inherit" });
  }
  execSync("npm run build", { cwd: posRoot, stdio: "inherit" });

  previewProc = spawn(
    "npm",
    ["run", "preview", "--", "--strictPort", "--host", "127.0.0.1", "--port", String(previewPort)],
    {
      cwd: posRoot,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
      shell: false,
    },
  );

  await waitForHttpOk(`${POS_TICKET_BASE_URL}/`, 180_000);
}

export function ensurePosTicketServer(): Promise<void> {
  if (!startPromise) startPromise = startPosTicketServer();
  return startPromise;
}

export async function stopPosTicketServer(): Promise<void> {
  if (!previewProc) return;
  const proc = previewProc;
  previewProc = null;
  startPromise = null;
  proc.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    proc.once("exit", () => resolve());
    setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {
        // ignore
      }
      resolve();
    }, 5_000);
  });
}

const FIXED_CLOCK = new Date("2025-06-01T10:00:00+07:00");

export async function openPosTicketPackageScreen(page: Page): Promise<void> {
  await page.clock.install({ time: FIXED_CLOCK });
  await page.goto(`${POS_TICKET_BASE_URL}/?demo=1&fresh=1`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
  await page.locator(TICKET_PACKAGE_CARD_SELECTOR).first().waitFor({ state: "visible", timeout: 15_000 });
}

export async function openPosTicketIdle(page: Page): Promise<void> {
  await page.clock.install({ time: FIXED_CLOCK });
  await page.goto(`${POS_TICKET_BASE_URL}/?demo=1&fresh=1`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.locator(TICKET_PRIMARY_BUTTON_SELECTOR).first().waitFor({ state: "visible", timeout: 15_000 });
}