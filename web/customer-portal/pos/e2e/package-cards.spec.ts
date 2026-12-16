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
  packages: { tier: number; name: { vi: string } }[];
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
});
