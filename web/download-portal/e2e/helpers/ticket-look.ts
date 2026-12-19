import { expect, type Page } from "@playwright/test";

export const TICKET_BASE = "http://127.0.0.1:4324";

export const TICKET_PRIMARY_SELECTOR = ".pos-idle__starts .roomio-button";
export const TICKET_CARD_SELECTOR = "#look-card.roomio-card";

export const DOWNLOAD_PRIMARY_SELECTOR = "#download-all";
export const DOWNLOAD_CARD_SELECTOR = "#view-processing .roomio-card";

export type LookSnapshot = {
  backgroundColor: string;
  fontFamily: string;
  borderRadius: string;
  boxShadow: string;
  border: string;
};

function normalizeBorderRadius(value: string): string {
  if (value === "50%" || value === "9999px") return "full";
  const n = parseFloat(value);
  if (!Number.isNaN(n) && (n >= 1_000_000 || n === 2_147_483_648)) return "full";
  if (/e\+?3\d/i.test(value)) return "full";
  return value.replace(/\s+/g, " ").trim();
}

function normalizePx(value: string): string {
  if (value.endsWith("px")) {
    const n = parseFloat(value);
    if (!Number.isNaN(n)) return `${n}px`;
  }
  return value.replace(/\s+/g, " ").trim();
}

function normalizeBoxShadow(value: string): string {
  if (value === "" || value === "none") return "none";
  return value.replace(/\s+/g, " ").trim();
}

function normalizeFontFamily(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

export async function readLookSnapshot(page: Page, selector: string): Promise<LookSnapshot> {
  await page.locator(selector).first().waitFor({ state: "visible", timeout: 30_000 });
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`missing element for look snapshot: ${sel}`);
    const cs = getComputedStyle(el);

    const canonColor = (raw: string): string => {
      if (!raw || raw === "transparent") return raw;
      const probe = document.createElement("div");
      probe.style.display = "none";
      probe.style.backgroundColor = raw;
      document.documentElement.appendChild(probe);
      const resolved = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return resolved;
    };

    const sides = ["Top", "Right", "Bottom", "Left"] as const;
    const border = sides
      .map((side) => {
        const width = cs[`border${side}Width` as keyof CSSStyleDeclaration] as string;
        const style = cs[`border${side}Style` as keyof CSSStyleDeclaration] as string;
        const color = canonColor(cs[`border${side}Color` as keyof CSSStyleDeclaration] as string);
        return `${width}\t${style}\t${color}`;
      })
      .join("\n");

    return {
      backgroundColor: canonColor(cs.backgroundColor),
      fontFamily: cs.fontFamily,
      borderRadius: cs.borderRadius,
      boxShadow: cs.boxShadow,
      border,
    };
  }, selector);
}

export function normalizeLookSnapshot(snap: LookSnapshot): LookSnapshot {
  return {
    backgroundColor: snap.backgroundColor,
    fontFamily: normalizeFontFamily(snap.fontFamily),
    borderRadius: normalizeBorderRadius(snap.borderRadius),
    boxShadow: normalizeBoxShadow(snap.boxShadow),
    border: snap.border
      .split("\n")
      .map((line) => {
        const [width, style, color] = line.split("\t");
        return `${normalizePx(width ?? "")}\t${style ?? ""}\t${color ?? ""}`;
      })
      .join("\n"),
  };
}

async function colorsEquivalent(page: Page, a: string, b: string): Promise<boolean> {
  return page.evaluate(({ left, right }) => {
    if (left === right) return true;
    const resolveBg = (raw: string) => {
      if (!raw || raw === "transparent") return raw;
      const probe = document.createElement("div");
      probe.style.display = "none";
      probe.style.backgroundColor = raw;
      document.documentElement.appendChild(probe);
      const resolved = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return resolved;
    };
    return resolveBg(left) === resolveBg(right);
  }, { left: a, right: b });
}

async function bordersEquivalent(page: Page, a: string, b: string): Promise<boolean> {
  const sidesA = a.split("\n");
  const sidesB = b.split("\n");
  if (sidesA.length !== sidesB.length) return false;
  for (let i = 0; i < sidesA.length; i++) {
    const [widthA, styleA, colorA] = sidesA[i]!.split("\t");
    const [widthB, styleB, colorB] = sidesB[i]!.split("\t");
    if (normalizePx(widthA ?? "") !== normalizePx(widthB ?? "")) return false;
    if (styleA !== styleB) return false;
    if (!(await colorsEquivalent(page, colorA ?? "", colorB ?? ""))) return false;
  }
  return true;
}

export async function assertLookParity(
  page: Page,
  download: LookSnapshot,
  ticket: LookSnapshot,
  label: string,
): Promise<void> {
  const d = normalizeLookSnapshot(download);
  const t = normalizeLookSnapshot(ticket);
  const mismatches: string[] = [];

  if (!(await colorsEquivalent(page, download.backgroundColor, ticket.backgroundColor))) {
    mismatches.push(`${label} · backgroundColor: download=${d.backgroundColor} · ticket=${t.backgroundColor}`);
  }
  if (d.fontFamily !== t.fontFamily) {
    mismatches.push(`${label} · fontFamily: download=${d.fontFamily} · ticket=${t.fontFamily}`);
  }
  if (d.borderRadius !== t.borderRadius) {
    mismatches.push(`${label} · borderRadius: download=${d.borderRadius} · ticket=${t.borderRadius}`);
  }
  if (d.boxShadow !== t.boxShadow) {
    mismatches.push(`${label} · boxShadow: download=${d.boxShadow} · ticket=${t.boxShadow}`);
  }
  if (!(await bordersEquivalent(page, download.border, ticket.border))) {
    mismatches.push(`${label} · border: download=${d.border} · ticket=${t.border}`);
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

export async function openTicketCardSpecimen(page: Page): Promise<void> {
  await page.goto(`${TICKET_BASE}/look-e2e-specimens.html`);
  await page.locator(TICKET_CARD_SELECTOR).waitFor({ state: "visible", timeout: 15_000 });
}