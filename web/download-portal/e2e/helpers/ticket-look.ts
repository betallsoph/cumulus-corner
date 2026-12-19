import { expect, type Page } from "@playwright/test";

export const TICKET_BASE = "http://127.0.0.1:4324";

export const TICKET_PRIMARY_SELECTOR = ".pos-idle__starts .roomio-button";

export const DOWNLOAD_PRIMARY_SELECTOR = "#download-all";
export const DOWNLOAD_CARD_SELECTOR = "#view-ready .thumb-btn.roomio-card";

/** Canonical white surface for plain `.roomio-card` on the ticket page. */
export const ROOMIO_CARD_WHITE_BG = "rgb(255, 255, 255)";

/** Package-screen card without a tier tint class (plain white `roomio-card`). */
export const TICKET_PLAIN_WHITE_ROOMIO_CARD_SELECTOR =
  "button.roomio-card.pos-pkg-card:not(.bg-yellow-100):not(.bg-pink-100):not(.bg-green-100):not(.bg-violet-100):not(.bg-orange-100)";

export type LookSnapshot = {
  backgroundColor: string;
  fontFamily: string;
  borderRadius: string;
  boxShadow: string;
  border: string;
};

export async function readTicketPlainWhiteRoomioCardSnapshot(page: Page): Promise<LookSnapshot> {
  const card = page.locator(TICKET_PLAIN_WHITE_ROOMIO_CARD_SELECTOR).first();
  await card.waitFor({ state: "visible", timeout: 15_000 });
  return card.evaluate((el) => {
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
  });
}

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
  phone: LookSnapshot,
  ticket: LookSnapshot,
  label: string,
): void {
  const keys = ["backgroundColor", "fontFamily", "borderRadius", "boxShadow", "border"] as const;
  const mismatches: string[] = [];
  for (const key of keys) {
    if (phone[key] !== ticket[key]) {
      mismatches.push(`${label} · ${key}: phone=${phone[key]} · ticket=${ticket[key]}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}

export function assertCardBackgroundWhite(snapshot: LookSnapshot, label: string): void {
  expect(snapshot.backgroundColor, `${label} · backgroundColor`).toBe(ROOMIO_CARD_WHITE_BG);
}

export async function openTicketIdle(page: Page): Promise<void> {
  await page.goto(`${TICKET_BASE}/?demo=demo&fresh=1`);
  await page.locator(".pos-shell").waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { __posMock?: unknown }).__posMock != null, {
    timeout: 15_000,
  });
  await page.locator(TICKET_PRIMARY_SELECTOR).first().waitFor({ state: "visible" });
}

/** Vietnamese start → package screen with a visible plain white `.roomio-card`. */
export async function openPosTicketPlainWhiteRoomioCard(page: Page): Promise<void> {
  await openTicketIdle(page);
  await page.getByRole("button", { name: "Tiếng Việt · Chạm để bắt đầu" }).click();
  const card = page.locator(TICKET_PLAIN_WHITE_ROOMIO_CARD_SELECTOR).first();
  await card.waitFor({ state: "visible", timeout: 15_000 });
  await card.evaluate((el, whiteBg) => {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg !== whiteBg) {
      throw new Error(`expected plain white roomio card background ${whiteBg}, got ${bg}`);
    }
  }, ROOMIO_CARD_WHITE_BG);
}