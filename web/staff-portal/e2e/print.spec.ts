import { expect, test, type Page } from "@playwright/test";
import { advance, copy, FIXED_CLOCK, openBoard, pollWhileDisconnectedSec } from "./helpers/staff.ts";

async function openPrint(page: Page, print: string, demo = "quiet") {
  await page.clock.install({ time: FIXED_CLOCK });
  await page.goto(`/?demo=${demo}&print=${print}`);
  await expect(page.getByTestId("printer-panel")).toBeVisible();
}
const cards = (page: Page) => page.locator("[data-testid^=needs-print-]");
const printer = (page: Page) => page.getByTestId("printer-printer-1");
const panel = (page: Page, call: "toggleService" | "addJob" | "fixed") =>
  page.evaluate((what) => {
    const mock = (
      window as unknown as {
        __printMock: { toggleService(): void; addJob(): void; setProblem(reason: string): void };
      }
    ).__printMock;
    if (what === "fixed") mock.setProblem("");
    else mock[what]();
  }, call);

const PROBLEMS = [
  ["paper-jam", copy.printProblem.paper_jam, copy.printerState.stopped],
  ["cover-open", copy.printProblem.cover_open, copy.printerState.stopped],
  ["ink-empty", copy.printProblem.ink_empty, copy.printerState.stopped],
  ["printer-offline", copy.printProblem.printer_offline, copy.printerState.offline],
  ["too-slow", copy.printProblem.too_slow, copy.printerState.printing],
  ["unknown", copy.printProblem.unknown, copy.printerState.stopped],
] as const;

test.describe("Printing", () => {
  test("a working printer: state, paper and ink, and nothing for staff to do", async ({ page }) => {
    await openBoard(page, "quiet");
    await expect(printer(page)).toContainText(copy.printerState.idle);
    await expect(printer(page)).toContainText(copy.paperLeft(14, 20));
    await expect(printer(page)).toContainText("BK 82%");
    await expect(page.getByTestId("needs-action-column")).toContainText(copy.needsActionEmpty);
    await expect(page.getByTestId("print-down")).toHaveCount(0);
  });

  for (const [name, problem, state] of PROBLEMS) {
    test(`${name}: the card says what to do, and goes away when the job prints again`, async ({
      page,
    }) => {
      await openPrint(page, name, "demo");
      await expect(cards(page)).toHaveCount(1);
      await expect(cards(page)).toContainText(problem.title);
      await expect(cards(page)).toContainText(problem.todo);
      await expect(cards(page)).toContainText("Buồng 2 · Ảnh trong gói · 2 bản");
      await expect(cards(page).getByText("Không chắc tờ 1 trong 2 tờ")).toHaveCount(
        name === "unknown" ? 1 : 0,
      );
      await expect(printer(page)).toContainText(state);
      // Above the orders, so it is on screen however many orders wait.
      await expect(cards(page).getByRole("button", { name: copy.printRetry })).toBeInViewport();

      await cards(page).getByRole("button", { name: copy.printRetry }).click();
      await expect(cards(page)).toHaveCount(0);
      await expect(printer(page)).toContainText(copy.printerState.printing);
      await advance(page, 30_000);
      await expect(printer(page)).toContainText(copy.printerState.idle);
    });
  }

  test("no paper: retry says it did not help, loading paper lets the job go on", async ({ page }) => {
    await openPrint(page, "paper-empty");
    await expect(printer(page)).toContainText(copy.paperLeft(0, 20));
    await cards(page).getByRole("button", { name: copy.printRetry }).click();
    await expect(cards(page).getByRole("status")).toHaveText(copy.printStillStuck);

    await printer(page).getByRole("button", { name: copy.paperLoaded }).click();
    const dialog = page.getByTestId("paper-dialog");
    const count = dialog.getByLabel(copy.paperCount);
    const confirm = dialog.getByRole("button", { name: copy.paperLoaded });
    await expect(count).toHaveValue("20");
    for (const wrong of ["", "0", "21"]) {
      await count.fill(wrong);
      await expect(confirm).toBeDisabled();
    }
    await count.fill("18");
    await count.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(printer(page)).toContainText(copy.paperLeft(18, 20));
    await expect(cards(page)).toHaveCount(0);
  });

  test("a printer fixed by hand goes on by itself, without any button", async ({ page }) => {
    await openPrint(page, "paper-jam");
    await expect(cards(page)).toHaveCount(1);
    await panel(page, "fixed");
    await expect(cards(page)).toHaveCount(0);
    await expect(printer(page)).toContainText(copy.printerState.printing);
  });

  test("low paper is a warning on the printer, not yet a card", async ({ page }) => {
    await openPrint(page, "low");
    await expect(printer(page)).toContainText(`${copy.paperLeft(2, 20)}, ${copy.paperLow}`);
    await expect(cards(page)).toHaveCount(0);
  });

  test("reprints a stuck job with a reason and a number of copies", async ({ page }) => {
    await openPrint(page, "ink-empty");
    await cards(page).getByRole("button", { name: copy.printReprint }).click();
    const dialog = page.getByTestId("reprint-dialog");
    await expect(dialog).toContainText(copy.reprintStuckHint);
    const confirm = dialog.getByRole("button", { name: copy.printReprint });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("button", { name: "3", exact: true }).click();
    await dialog.getByLabel(copy.reprintReason).fill("Ảnh bị lem mực");
    await confirm.click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: copy.printJobsOpen }).click();
    const newest = page.getByTestId("print-jobs-dialog").locator("tbody tr").first();
    await expect(newest).toContainText(copy.printKind.reprint);
    await expect(newest).toContainText("Ảnh bị lem mực");
    await expect(newest.locator("td").nth(3)).toHaveText("3");
    // The stuck job is still there: only a cancel takes it away.
    await expect(cards(page)).toHaveCount(1);
  });

  test("cancels a stuck job with a reason", async ({ page }) => {
    await openPrint(page, "paper-jam");
    await cards(page).getByRole("button", { name: copy.printCancel }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: copy.dialogConfirm })).toBeDisabled();
    await dialog.locator("textarea").fill("Khách về rồi");
    await dialog.getByRole("button", { name: copy.dialogConfirm }).click();
    await expect(dialog).toHaveCount(0);
    await expect(cards(page)).toHaveCount(0);
    await page.getByRole("button", { name: copy.printJobsOpen }).click();
    const row = page.getByTestId("print-jobs-dialog").getByRole("row", { name: /Khách về rồi/ });
    await expect(row).toContainText(copy.printState.cancelled);
    await expect(row.getByRole("button")).toHaveCount(0);
  });

  test("today's list: reprint a finished job, and one whose picture is gone", async ({ page }) => {
    await openPrint(page, "ok");
    await page.getByRole("button", { name: copy.printJobsOpen }).click();
    const list = page.getByTestId("print-jobs-dialog");
    const rows = list.locator("tbody tr");
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText(copy.printState.done);

    const dialog = page.getByTestId("reprint-dialog");
    await rows.last().getByRole("button", { name: copy.printReprint }).click();
    await expect(dialog).not.toContainText(copy.reprintStuckHint);
    await dialog.getByLabel(copy.reprintReason).fill("Khách xin thêm");
    await dialog.getByRole("button", { name: copy.printReprint }).click();
    await expect(dialog.getByRole("status")).toHaveText(copy.reprintPictureGone);
    await dialog.getByRole("button", { name: copy.dialogCancel }).click();

    await rows.first().getByRole("button", { name: copy.printReprint }).click();
    await dialog.getByLabel(copy.reprintReason).fill("Khách làm rách");
    await dialog.getByRole("button", { name: copy.printReprint }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toContainText("Khách làm rách");
    await advance(page, 12_000);
    await expect(rows.first()).toContainText(copy.printState.done);

    await page.keyboard.press("Escape");
    await expect(list).toHaveCount(0);
  });

  test("print service down: one line says so, the rest of the board works, printing comes back", async ({
    page,
  }) => {
    await openPrint(page, "paper-jam");
    await panel(page, "toggleService");
    await expect(page.getByTestId("print-down")).toHaveText(copy.printDown);
    // What was known stays on screen, and its buttons say honestly that they did nothing.
    await cards(page).getByRole("button", { name: copy.printRetry }).click();
    await expect(cards(page).getByRole("status")).toHaveText(copy.errorRetry);
    await cards(page).getByRole("button", { name: copy.printReprint }).click();
    const dialog = page.getByTestId("reprint-dialog");
    await dialog.getByLabel(copy.reprintReason).fill("Ảnh nhòe");
    await dialog.getByRole("button", { name: copy.printReprint }).click();
    await expect(dialog.getByRole("status")).toHaveText(copy.reprintUnsure);
    await dialog.getByRole("button", { name: copy.dialogCancel }).click();

    await page.getByTestId("manual-ticket-btn").click();
    const manual = page.getByTestId("manual-ticket-dialog");
    await manual.getByRole("button", { name: "Học Sinh Đà Lạt" }).click();
    await manual.getByTestId("manual-method-bank").click();
    await manual.getByRole("button", { name: copy.action.createQr }).click();
    await expect(page.getByTestId("transfer-dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await panel(page, "toggleService");
    await expect(page.getByTestId("print-down")).toHaveCount(0);
  });

  test("a service that is down from the start is asked again, and never blocks the board", async ({
    page,
  }) => {
    await openPrint(page, "down");
    await expect(page.getByTestId("print-down")).toBeVisible();
    await expect(page.getByTestId("staff-top-bar")).toBeVisible();
    await expect(printer(page)).toHaveCount(0);
    await advance(page, 3 * pollWhileDisconnectedSec * 1000);
    await expect(page.getByTestId("print-down")).toBeVisible();
    await panel(page, "toggleService");
    await expect(printer(page)).toBeVisible();
    await expect(page.getByTestId("print-down")).toHaveCount(0);
  });

  test("every card and the reprint dialog fit: no word is cut off", async ({ page }) => {
    await openPrint(page, "all-stuck");
    await expect(cards(page)).toHaveCount(7);
    const cutOff = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".roomio-card, .roomio-window, button")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent?.trim().slice(0, 40)),
      );
    expect(await cutOff()).toEqual([]);
    await cards(page).first().getByRole("button", { name: copy.printReprint }).click();
    expect(await cutOff()).toEqual([]);
    const box = (await page.getByTestId("reprint-dialog").boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  });
});
