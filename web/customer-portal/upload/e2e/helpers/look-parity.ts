import { expect, type Locator } from "@playwright/test";

export const LOOK_PARITY_PROPS = [
  "border",
  "boxShadow",
  "borderRadius",
  "fontFamily",
  "backgroundColor",
] as const;

export type LookParitySnapshot = Record<(typeof LOOK_PARITY_PROPS)[number], string>;

const GENERIC_FONT_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "monospace",
  "cursive",
  "fantasy",
]);

function normalizeFontFamily(value: string): string {
  const families = value
    .split(",")
    .map((part) => part.trim().replace(/^["']|["']$/g, ""))
    .filter((name) => name && !GENERIC_FONT_FAMILIES.has(name.toLowerCase()));
  return families.join(", ");
}

function normalizeBoxShadow(value: string): string {
  if (value === "none" || value === "") return "none";
  const layers = value
    .split(/,(?![^(]*\))/)
    .map((layer) => layer.trim())
    .filter((layer) => !/^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)\s+0px\s+0px\s+0px\s+0px$/.test(layer));
  if (layers.length === 0) return "none";
  return layers
    .map((layer) => layer.replace(/\brgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)[^)]*\)/g, "rgb($1, $2, $3)"))
  .join(", ");
}

function normalizeBorderRadius(value: string): string {
  const parts = value.split(/\s+/).map((part) => {
    if (part === "50%" || part === "9999px") return "full";
    const n = parseFloat(part);
    if (!Number.isNaN(n) && (n >= 1_000_000 || n === 2_147_483_648)) return "full";
    if (/e\+?3\d/i.test(part)) return "full";
    return part;
  });
  return parts.join(" ").trim();
}

function normalizeCssValue(prop: string, value: string): string {
  if (prop === "borderRadius") return normalizeBorderRadius(value);
  if (prop === "boxShadow") return normalizeBoxShadow(value);
  if (prop === "fontFamily") return normalizeFontFamily(value);
  return value.replace(/\s+/g, " ").trim();
}

export async function readLookParity(locator: Locator): Promise<LookParitySnapshot> {
  await locator.waitFor({ state: "attached" });
  return locator.evaluate((el) => {
    const cs = getComputedStyle(el as HTMLElement);
    const canonColor = (raw: string): string => {
      if (!raw || raw === "transparent") return raw;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return raw;
      try {
        ctx.fillStyle = "#000000";
        ctx.fillStyle = raw;
      } catch {
        return raw;
      }
      const hex = ctx.fillStyle;
      if (typeof hex !== "string" || !hex.startsWith("#") || hex.length < 7) return raw;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgb(${r}, ${g}, ${b})`;
    };
    const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth];
    const width = widths.every((w) => w === widths[0]) ? widths[0] : widths.join(" ");
    const border = `${width} ${cs.borderTopStyle} ${canonColor(cs.borderTopColor)}`;
    return {
      border: border.replace(/\s+/g, " ").trim(),
      boxShadow: cs.boxShadow,
      borderRadius: cs.borderRadius,
      fontFamily: cs.fontFamily,
      backgroundColor: canonColor(cs.backgroundColor),
    };
  });
}

export async function assertUploadMatchesTicket(
  ticketLocator: Locator,
  uploadLocator: Locator,
  label: string,
): Promise<void> {
  const [ticket, upload] = await Promise.all([
    readLookParity(ticketLocator),
    readLookParity(uploadLocator),
  ]);
  const mismatches: string[] = [];
  for (const prop of LOOK_PARITY_PROPS) {
    const a = normalizeCssValue(prop, upload[prop] ?? "");
    const b = normalizeCssValue(prop, ticket[prop] ?? "");
    if (a !== b) {
      mismatches.push(`${label} · ${prop}: upload=${a} · ticket=${b}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}