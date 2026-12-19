import { expect, type Locator } from "@playwright/test";

export const LOOK_PARITY_PROPS = [
  "border",
  "boxShadow",
  "borderRadius",
  "fontFamily",
  "backgroundColor",
] as const;

export type LookParitySnapshot = Record<(typeof LOOK_PARITY_PROPS)[number], string>;

export async function readLookParity(locator: Locator): Promise<LookParitySnapshot> {
  await locator.waitFor({ state: "attached" });
  return locator.evaluate((el) => {
    const cs = getComputedStyle(el as HTMLElement);
    return {
      border: cs.border,
      boxShadow: cs.boxShadow,
      borderRadius: cs.borderRadius,
      fontFamily: cs.fontFamily,
      backgroundColor: cs.backgroundColor,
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
    const a = upload[prop] ?? "";
    const b = ticket[prop] ?? "";
    if (a !== b) {
      mismatches.push(`${label} · ${prop}: upload=${a} · ticket=${b}`);
    }
  }
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}