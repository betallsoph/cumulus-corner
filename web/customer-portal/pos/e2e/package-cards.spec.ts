import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { openPos, selectPackageByName, startVi } from "./helpers/pos";
import { PACKAGE_TIER_BG_CLASS, packageTierBgClass } from "../src/packageTier.ts";

const packagesPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../shared-contracts/data/packages.json",
);

type Catalog = {
  packages: {
    tier: number;
    name: { vi: string };
    digital: boolean;
    prints: { shape: "strip" | "large"; count: number };
  }[];
};

test.describe("package cards by tier", () => {
  test("one color per tier, exactly one Selected card", async ({ page }) => {
    const catalog = JSON.parse(fs.readFileSync(packagesPath, "utf8")) as Catalog;

    await openPos(page, "demo");
    await startVi(page);

    for (const pkg of catalog.packages) {
      const card = page.locator("button.pos-pkg-card").filter({ hasText: pkg.name.vi });
      await expect(card, pkg.name.vi).toHaveCount(1);
      const tierClass = packageTierBgClass(pkg.tier);
      if (tierClass) {
        await expect(card).toHaveClass(new RegExp(`\\b${tierClass}\\b`));
      } else {
        for (const cls of Object.values(PACKAGE_TIER_BG_CLASS)) {
          await expect(card).not.toHaveClass(new RegExp(`\\b${cls}\\b`));
        }
      }
    }

    await selectPackageByName(page, /Nhóm Bạn/);
    await expect(page.getByText("Đang chọn", { exact: true })).toHaveCount(1);
    const selected = page.locator('button.pos-pkg-card[aria-pressed="true"]');
    await expect(selected).toHaveCount(1);
    await expect(selected).toContainText("Đang chọn");
    await expect(selected).toContainText("Nhóm Bạn");
    await expect(page.getByText("Gợi ý của tiệm", { exact: true })).toHaveCount(1);
    await expect(selected).not.toContainText("Gợi ý của tiệm");
  });

  test("the drawing shows as many prints as the package has", async ({ page }) => {
    const catalog = JSON.parse(fs.readFileSync(packagesPath, "utf8")) as Catalog;

    await openPos(page, "demo");
    await startVi(page);

    for (const pkg of catalog.packages) {
      const card = page.locator("button.pos-pkg-card").filter({ hasText: pkg.name.vi });
      await expect(card.locator("[data-print]"), pkg.name.vi).toHaveCount(pkg.prints.count);
      await expect(card.locator("[data-phone]"), pkg.name.vi).toHaveCount(pkg.digital ? 1 : 0);
      const word = pkg.prints.shape === "strip" ? "dải ảnh" : "tấm ảnh lớn";
      await expect(card).toContainText(`${pkg.prints.count} ${word}`);
    }
  });

  test("the chosen package's details show in one line, and cards do not move", async ({ page }) => {
    await openPos(page, "demo");
    await startVi(page);
    const detail = page.locator(".pos-pkg-detail");
    await expect(detail).toHaveText("Chạm vào một gói để coi gói đó có gì.");

    const card = page.locator("button.pos-pkg-card").filter({ hasText: "Học Sinh" });
    const before = await card.boundingBox();
    await selectPackageByName(page, /Thượng Lưu/);
    await expect(detail).toContainText("22 phút trong buồng. Chụp không giới hạn kiểu. 6 tấm ảnh lớn.");
    expect(await card.boundingBox()).toEqual(before);
  });
});
