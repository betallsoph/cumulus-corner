import type { Locator, Page } from "@playwright/test";
import type { RoomioSpecimenKind } from "./roomio-styles";
import {
  openPos,
  selectPackageByName,
  selectPeople,
  startVi,
  tapNext,
} from "./pos";

export const STYLE_GAP_ANNOTATIONS: string[] = [];

export function recordStyleGap(message: string): void {
  if (!STYLE_GAP_ANNOTATIONS.includes(message)) {
    STYLE_GAP_ANNOTATIONS.push(message);
  }
}

export async function openPosIdleSpecimens(page: Page): Promise<void> {
  await openPos(page, "demo");
}

export async function openPosPackageSpecimens(page: Page): Promise<void> {
  await openPos(page, "demo");
  await startVi(page);
  await selectPackageByName(page, /Nhóm Bạn/);
  await selectPeople(page, 2);
}

export async function openPosPackageWithVip(page: Page): Promise<void> {
  await openPos(page, "demo");
  await startVi(page);
  await selectPackageByName(page, /VIP|Combo VIP/);
  await selectPeople(page, 2);
}

export async function openPosInfoSpecimens(page: Page): Promise<void> {
  await openPosPackageSpecimens(page);
  await tapNext(page);
}

export function posLocatorFor(page: Page, kind: RoomioSpecimenKind): Locator {
  switch (kind) {
    case "primary-button":
      return page.locator(".pos-idle__starts .roomio-button").first();
    case "white-button":
      return page.locator(".pos-idle__starts .roomio-button-white").first();
    case "card":
      return page.locator("button.roomio-card:not(.roomio-blue-card)").first();
    case "blue-card":
      return page.locator(".roomio-blue-card").first();
    case "tab-inactive":
      return page.locator(".roomio-tab:not(.roomio-tab-active)").first();
    case "tab-active":
      return page.locator(".roomio-tab-active").first();
    case "segmented-control":
      return page.locator(".segmented-control").first();
    case "segmented-indicator":
      return page.locator(".segmented-control-indicator.segmented-control-indicator--ready").first();
    case "window":
      return page.locator(".roomio-window").first();
    case "window-bar":
      return page.locator(".roomio-window-bar").first();
    case "window-dot":
      return page.locator(".roomio-window-dot").first();
    case "keypad-key":
      return page.locator(".pos-keypad__key.roomio-button-white").first();
    case "consent":
      return page.locator(".pos-consent").first();
    case "badge":
      return page.locator(".roomio-blue-card span.text-sm").first();
    case "page-background":
      return page.locator("body");
    default:
      return page.locator(":root");
  }
}

export function specimenScreen(kind: RoomioSpecimenKind): "idle" | "package" | "info" {
  if (
    kind === "primary-button" ||
    kind === "white-button" ||
    kind === "page-background" ||
    kind === "window" ||
    kind === "window-bar" ||
    kind === "window-dot"
  ) {
    return "idle";
  }
  if (kind === "keypad-key" || kind === "consent") return "info";
  return "package";
}

export async function preparePosFor(page: Page, kind: RoomioSpecimenKind): Promise<void> {
  const screen = specimenScreen(kind);
  if (screen === "idle") await openPosIdleSpecimens(page);
  else if (screen === "info") await openPosInfoSpecimens(page);
  else if (kind === "blue-card" || kind === "badge") {
    await openPos(page, "demo");
    await startVi(page);
  } else if (kind === "card") {
    await openPos(page, "demo");
    await startVi(page);
    await selectPackageByName(page, /Nhóm Bạn/);
  } else {
    await openPosPackageSpecimens(page);
    if (kind === "segmented-control" || kind === "segmented-indicator") {
      await page.locator(".segmented-control-indicator--ready").waitFor({ timeout: 10_000 });
      await page.waitForFunction(() => {
        const el = document.querySelector(".segmented-control");
        return el != null && !el.classList.contains("segmented-control-pulse");
      });
    }
  }
}
