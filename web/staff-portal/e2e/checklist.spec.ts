import { expect, test, type Page } from "@playwright/test";
import { advance, copy, typeMoney } from "./helpers/staff.ts";

async function openAt(page: Page, time: string, query: string) {
  await page.clock.install({ time: new Date(`2025-06-01T${time}+07:00`) });
  await page.goto(`/?${query}`);
  await expect(page.getByTestId("checklist-bar")).toBeVisible();
}
const dialog = (page: Page) => page.getByTestId("checklist-dialog");
const item = (page: Page, key: string) => page.getByTestId(`checklist-item-${key}`);
const tone = (page: Page, key: string) => item(page, key).locator(".roomio-label");
const openList = async (page: Page, kind: "opening" | "closing") => {
  await page.getByTestId(`checklist-open-${kind}`).click();
  await expect(page.getByTestId("checklist-left")).toBeVisible();
};
const change = (page: Page, what: "setInternet" | "setPhotosWaiting" | "setBoothBusy") =>
  page.evaluate(
    (fn) => (window as unknown as { __staffMock: Record<string, () => void> }).__staffMock[fn]!(),
    what,
  );
const togglePrintService = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __printMock: { toggleService(): void } }).__printMock.toggleService(),
  );

test.describe("Opening and closing checklists", () => {
  test("morning: the drawer is counted from the list, staff tick their part, the shop opens", async ({
    page,
  }) => {
    await openAt(page, "08:40:00", "demo=quiet");
    const notice = page.getByTestId("checklist-notice");
    await expect(notice).toHaveText(copy.checklistOpeningTodo("09:00"));
    await openList(page, "opening");
    // One booth and one printer: the list names what this shop has, and nothing else.
    await expect(dialog(page).locator("[data-testid^='checklist-item-printer']")).toHaveCount(1);
    await expect(dialog(page).locator("[data-testid^='checklist-item-test_shot']")).toHaveCount(1);
    await expect(page.getByTestId("checklist-left")).toHaveText(copy.checklistLeft(3));

    await item(page, "drawer_open").getByRole("button", { name: copy.shiftOpen }).click();
    const shift = page.getByTestId("open-shift-dialog");
    await shift.locator("input").fill("Lan");
    await typeMoney(shift, "500000");
    await shift.getByTestId("open-shift-confirm").click();
    await expect(tone(page, "drawer_open")).toHaveText(copy.checklistState.ok);

    const finish = dialog(page).getByRole("button", { name: copy.checklistFinish.opening });
    await dialog(page).getByLabel(copy.checklistName).fill("Lan");
    await expect(finish).toBeDisabled();
    await item(page, "test_print:printer-1").getByRole("button", { name: copy.checklistTick }).click();
    await item(page, "test_shot:1").getByRole("button", { name: copy.checklistTick }).click();
    await expect(page.getByTestId("checklist-left")).toHaveText(copy.checklistReady);

    // A tick by mistake can be taken back.
    await item(page, "test_shot:1").getByRole("button", { name: copy.checklistUndo }).click();
    await expect(finish).toBeDisabled();
    await item(page, "test_shot:1").getByRole("button", { name: copy.checklistTick }).click();
    await finish.click();
    await expect(page.getByTestId("checklist-when")).toHaveText(
      copy.checklistDone.opening("08:40", "Lan"),
    );
    await dialog(page).getByRole("button", { name: copy.checklistBack }).click();
    await expect(notice).toHaveText(copy.checklistDone.opening("08:40", "Lan"));
    await expect(page.getByTestId("skip-banner")).toHaveCount(0);
  });

  test("evening: the notice comes by itself, customers leave, photos wait until the morning", async ({
    page,
  }) => {
    await openAt(page, "20:44:50", "demo=quiet&checklist=opened");
    const notice = page.getByTestId("checklist-notice");
    await expect(notice).toHaveText(copy.checklistDone.opening("08:50", "Lan"));
    await advance(page, 11_000);
    await expect(notice).toHaveText(copy.checklistClosingDue("21:00"));

    await change(page, "setBoothBusy");
    await change(page, "setPhotosWaiting");
    await change(page, "setInternet");
    await openList(page, "closing");
    await expect(tone(page, "booth_empty:1")).toHaveText(copy.checklistState.waiting);
    await change(page, "setBoothBusy");
    await advance(page, 6_000);
    await expect(tone(page, "booth_empty:1")).toHaveText(copy.checklistState.ok);

    const photos = item(page, "photos_sent");
    await expect(photos).toContainText(copy.checklistReason.photos_stopped(3));
    await photos.getByRole("button", { name: copy.checklistSkip.tomorrow }).click();
    const skip = page.getByTestId("skip-item-dialog");
    const confirm = skip.getByRole("button", { name: copy.dialogConfirm });
    await expect(confirm).toBeDisabled();
    await skip.getByLabel(copy.shiftStaffName).fill("Mai");
    await skip.getByLabel(copy.checklistSkipNote).fill("Mất mạng từ 20 giờ");
    await confirm.click();
    await expect(skip).toHaveCount(0);
    await expect(tone(page, "photos_sent")).toHaveText(copy.checklistSkipped.tomorrow);
    await expect(photos).toContainText("Mai bấm lúc 20:45. Ghi chú: Mất mạng từ 20 giờ");
    await expect(page.getByTestId("skip-banner")).toContainText("Mai");
    await expect(page.getByTestId("skip-banner")).toContainText("Ảnh hôm nay lên cloud");

    // Sent after all: green again without anybody taking the skip back.
    await change(page, "setInternet");
    await change(page, "setPhotosWaiting");
    await advance(page, 6_000);
    await expect(tone(page, "photos_sent")).toHaveText(copy.checklistState.ok);
  });

  test("a service that is down makes its item red, and green again when it is back", async ({
    page,
  }) => {
    await openAt(page, "08:40:00", "demo=quiet&checklist=offline");
    await openList(page, "opening");
    await expect(tone(page, "printer:printer-1")).toHaveText(copy.checklistState.ok);
    await togglePrintService(page);
    await advance(page, 6_000);
    await expect(item(page, "printer")).toContainText(copy.checklistNoAnswer.printer);
    await expect(tone(page, "printer")).toHaveClass(/label-error/);
    // The other items still have their own result.
    await expect(tone(page, "database")).toHaveText(copy.checklistState.ok);
    await togglePrintService(page);
    await advance(page, 6_000);
    await expect(tone(page, "printer:printer-1")).toHaveText(copy.checklistState.ok);

    // Without internet the shop opens for cash: one press covers all that waits for it.
    await item(page, "internet").getByRole("button", { name: copy.checklistSkip.cash_only }).click();
    const skip = page.getByTestId("skip-item-dialog");
    await skip.getByLabel(copy.shiftStaffName).fill("Lan");
    await skip.getByRole("button", { name: copy.dialogConfirm }).click();
    for (const key of ["cloud", "bank", "photos_sent"]) {
      await expect(item(page, key)).toContainText("Lan bấm lúc 08:40");
      await expect(item(page, key).getByRole("button")).toHaveCount(0);
    }
    await item(page, "internet").getByRole("button", { name: copy.checklistUndo }).click();
    await expect(tone(page, "cloud")).toHaveText(copy.checklistState.problem);
  });

  test("low paper is loaded from the list", async ({ page }) => {
    await openAt(page, "08:40:00", "demo=quiet&print=low");
    await openList(page, "opening");
    const printer = item(page, "printer:printer-1");
    await printer.getByRole("button", { name: copy.paperLoaded }).click();
    await page.getByTestId("paper-dialog").getByRole("button", { name: copy.paperLoaded }).click();
    await expect(printer).toContainText(copy.checklistOk.printer(20));
  });

  for (const [query, kind, time] of [
    ["demo=two-ipads&checklist=offline&print=down", "opening", "08:40:00"],
    ["demo=two-ipads&checklist=big-shop&print=low", "opening", "08:40:00"],
    ["demo=demo&checklist=closing-busy&print=all-stuck", "closing", "20:50:00"],
  ] as const) {
    test(`fits the screen: ${query}`, async ({ page }) => {
      await openAt(page, time, query);
      await openList(page, kind);
      const cut = await dialog(page).evaluate((root) => {
        const { innerHeight, innerWidth } = window;
        const box = root.getBoundingClientRect();
        const wide = [root, ...root.querySelectorAll<HTMLElement>("*")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
          .map((el) => `${el.tagName}.${el.className}`);
        const outside = box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth;
        return { wide, outside };
      });
      expect(cut).toEqual({ wide: [], outside: false });
      // The last item can be reached, and the button at the end is always in view.
      const last = dialog(page).locator("[data-testid^='checklist-item-']").last();
      await last.scrollIntoViewIfNeeded();
      await expect(last.getByRole("button", { name: copy.checklistTick })).toBeInViewport();
      await expect(
        dialog(page).getByRole("button", { name: copy.checklistFinish[kind] }),
      ).toBeInViewport();
    });
  }
});
