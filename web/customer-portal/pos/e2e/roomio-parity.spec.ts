import { test, expect } from "@playwright/test";
import {
  describeReferenceCapture,
  isRoomioDirAvailable,
  openRoomioReferencePage,
  resolveRoomioReferenceSource,
  roomioSkipReasonVi,
  type RoomioReferenceSource,
} from "./helpers/roomio-reference";
import { openPosIdleSpecimens, posLocatorFor, preparePosFor } from "./helpers/roomio-pos-specimens";
import {
  assertSelectedMatchesRoomioActive,
  assertStyleParity,
  ROOMIO_CONTRACT,
  type RoomioSpecimenKind,
  statesFor,
} from "./helpers/roomio-styles";

const ALL_SPECIMENS: RoomioSpecimenKind[] = [
  "primary-button",
  "white-button",
  "card",
  "card-pressed",
  "tab-inactive",
  "tab-active",
  "segmented-control",
  "segmented-indicator",
  "window",
  "window-bar",
  "window-dot",
  "keypad-key",
  "consent",
  "badge",
  "page-background",
];

const DEFAULT_POS_BASE_URL = "http://127.0.0.1:4173";

test.describe("29 — Giống roomio (getComputedStyle)", () => {
  let referenceSource: RoomioReferenceSource;

  // eslint-disable-next-line no-empty-pattern
  test.beforeAll(async ({}, testInfo) => {
    const skipReason = roomioSkipReasonVi();
    if (skipReason) {
      testInfo.skip(true, skipReason);
      return;
    }
    referenceSource = await resolveRoomioReferenceSource();
  });

  test("mọi mẫu khớp roomio (trừ cỡ chữ và chiều cao)", async ({ page, context, baseURL }) => {
    expect(isRoomioDirAvailable(), roomioSkipReasonVi() ?? "roomio").toBe(true);

    test.info().annotations.push({
      type: "roomio-reference",
      description: describeReferenceCapture(referenceSource!),
    });

    const posBase = baseURL ?? DEFAULT_POS_BASE_URL;
    const refPage = await context.newPage();
    await openRoomioReferencePage(refPage, posBase);

    for (const kind of ALL_SPECIMENS) {
      const contract = ROOMIO_CONTRACT[kind];
      const refSelector = contract.roomioSelector;

      await preparePosFor(page, kind);
      const posLoc = posLocatorFor(page, kind);
      const refLoc = refPage.locator(refSelector).first();

      expect(
        await refLoc.count(),
        `${kind}: thiếu mẫu tham chiếu roomio (${refSelector})`,
      ).toBeGreaterThan(0);
      expect(
        await posLoc.count(),
        `${kind}: thiếu trên POS (${contract.roomioClass})`,
      ).toBeGreaterThan(0);

      if (kind === "card-pressed") {
        await assertSelectedMatchesRoomioActive(refLoc, posLoc);
        continue;
      }

      for (const state of statesFor(kind)) {
        await assertStyleParity(refLoc, posLoc, kind, state);
      }
    }

    await refPage.close();
  });

  test("chụp nút primary POS và roomio", async ({ page, context, baseURL }, testInfo) => {
    const skipReason = roomioSkipReasonVi();
    if (skipReason) {
      testInfo.skip(true, skipReason);
      return;
    }

    const posBase = baseURL ?? DEFAULT_POS_BASE_URL;
    const refPage = await context.newPage();
    await openRoomioReferencePage(refPage, posBase);
    await openPosIdleSpecimens(page);

    const refBtn = refPage.locator("#button .roomio-button").first();
    const posBtn = page.locator(".pos-idle__starts .roomio-button").first();
    await expect(refBtn).toBeVisible();
    await expect(posBtn).toBeVisible();

    await testInfo.attach("roomio-primary.png", {
      body: await refBtn.screenshot(),
      contentType: "image/png",
    });
    await testInfo.attach("pos-primary.png", {
      body: await posBtn.screenshot(),
      contentType: "image/png",
    });

    await refPage.close();
  });
});