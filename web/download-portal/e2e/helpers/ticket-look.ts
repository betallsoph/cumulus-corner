import { expect, type Page } from "@playwright/test";

export const TICKET_BASE = "http://127.0.0.1:4324";

export const TICKET_PRIMARY_SELECTOR = ".pos-idle__starts .roomio-button";
export const TICKET_CARD_SELECTOR = "button.roomio-card.pos-pkg-card[aria-pressed='false']";

export const DOWNLOAD_PRIMARY_SELECTOR = "#download-all";
export const DOWNLOAD_CARD_SELECTOR = "#view-ready .thumb-btn.roomio-card.pos-pkg-card";

export type LookSnapshot = {
  backgroundColor: string;
  fontFamily: string;
  borderRadius: string;
  boxShadow: string;
  border: string;
};

export async function readLookSnapshot(page: Page, selector: string): Promise<LookSnapshot> {
  await page.locator(selector).first().waitFor({ state: "visible", timeout: 30_000 });
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`missing element for look snapshot: ${sel}`);
    const cs = getComputedStyle(el);

    const sides = ["Top", "Right", "Bottom", "Left"] as const;
    const border = sides
      .map((side) => {
        const width = cs[`border${side}Width` as keyof CSSStyleDeclaration] as string;
        const style = cs[`border${side}Style` as keyof CSSStyleDeclaration] as string;
        const color = cs[`border${side}Color` as keyof CSSStyleDeclaration] as string;
        return `${width}\t${style}\t${color}`;
      })
      .join("\n");

    return {
      backgroundColor: cs.backgroundColor,
      fontFamily: cs.fontFamily,
      borderRadius: cs.borderRadius,
      boxShadow: cs.boxShadow,
      border,
    };
  }, selector);
}

export function assertLookParity(
  download: LookSnapshot,
  ticket: LookSnapshot,
  label: string,
): void {
  const keys = ["backgroundColor", "fontFamily", "borderRadius", "boxShadow", "border"] as const;
  const mismatches: string[] = [];
  for (const key of keys) {
    if (download[key] !== ticket[key]) {
      mismatches.push(`${label} · ${key}: download=${download[key]} · ticket=${ticket[key]}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}

export async function openTicketIdle(page: Page): Promise<void> {
  await page.goto(`${TICKET_BASE}/?demo=demo&fresh=1`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { __posMock?: unknown }).__posMock != null, {
    timeout: 15_000,
  });
  await page.locator(TICKET_PRIMARY_SELECTOR).first().waitFor({ state: "visible" });
}

export async function openTicketPackageForCard(page: Page): Promise<void> {
  await openTicketIdle(page);
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
  await page.locator(TICKET_CARD_SELECTOR).first().waitFor({ state: "visible", timeout: 15_000 });
}