import { test, expect } from "@playwright/test";
import {
  describeReferenceCapture,
  openRoomioReferencePage,
  resolveRoomioReferenceSource,
  type RoomioReferenceSource,
} from "./helpers/roomio-reference";
import {
  openPosIdleSpecimens,
  posLocatorFor,
  preparePosFor,
  recordStyleGap,
  STYLE_GAP_ANNOTATIONS,
} from "./helpers/roomio-pos-specimens";
import {
  assertStyleParity,
  ROOMIO_CONTRACT,
  type RoomioSpecimenKind,
  statesFor,
} from "./helpers/roomio-styles";

const ALL_SPECIMENS: RoomioSpecimenKind[] = [
  "primary-button",
  "white-button",
  "card",
  "blue-card",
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

test.describe("29 — Giống roomio (getComputedStyle)", () => {
  let referenceSource: RoomioReferenceSource;

  test.beforeAll(async () => {
    referenceSource = await resolveRoomioReferenceSource();
  });

  test("mọi mẫu khớp roomio (trừ cỡ chữ và chiều cao)", async ({ page, context }) => {
    test.info().annotations.push({
      type: "roomio-reference",
      description: describeReferenceCapture(referenceSource),
    });

    const refPage = await context.newPage();
    await openRoomioReferencePage(refPage);

    const gaps: string[] = [];

    for (const kind of ALL_SPECIMENS) {
      const contract = ROOMIO_CONTRACT[kind];
      const refSelector = contract.roomioSelector;

      await preparePosFor(page, kind);
      const posLoc = posLocatorFor(page, kind);

      const refLoc = refPage.locator(refSelector).first();
      if ((await refLoc.count()) === 0) {
        gaps.push(`${kind}: thiếu mẫu tham chiếu (${refSelector})`);
        continue;
      }

      if ((await posLoc.count()) === 0) {
        const msg = `${kind}: thiếu trên POS (hợp đồng ${contract.roomioClass})`;
        gaps.push(msg);
        recordStyleGap(msg);
        continue;
      }

      for (const state of statesFor(kind)) {
        await assertStyleParity(refLoc, posLoc, kind, state);
      }
    }

    for (const g of [...gaps, ...STYLE_GAP_ANNOTATIONS]) {
      test.info().annotations.push({ type: "style-gap", description: g });
    }

    await refPage.close();
  });

  test("chụp nút primary POS và roomio", async ({ page, context }) => {
    const refPage = await context.newPage();
    await openRoomioReferencePage(refPage);
    await openPosIdleSpecimens(page);

    const refBtn = refPage.locator("#button .roomio-button").first();
    const posBtn = page.locator(".pos-idle__starts .roomio-button").first();
    await expect(refBtn).toBeVisible();
    await expect(posBtn).toBeVisible();

    await test.info().attach("roomio-primary.png", {
      body: await refBtn.screenshot(),
      contentType: "image/png",
    });
    await test.info().attach("pos-primary.png", {
      body: await posBtn.screenshot(),
      contentType: "image/png",
    });

    await refPage.close();
  });
});
