/**
 * Build POS dist for phone look e2e: temporarily appends a tier-99 catalog row so
 * the package screen renders a plain white `button.roomio-card` (no tier tint class).
 * Restores packages.json before exit; the white package stays baked in the dist.
 */
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../../../");
const packagesPath = path.join(repoRoot, "shared-contracts/data/packages.json");
const backupPath = `${packagesPath}.look-e2e-backup`;
const posRoot = path.join(repoRoot, "web/customer-portal/pos");

const LOOK_PKG = {
  id: "look-e2e-plain",
  tier: 99,
  name: { vi: "Look e2e plain", en: "Look e2e plain" },
  priceVnd: 1,
  minutes: { total: 12, shoot: 5, select: 7 },
  poses: 1,
  outputs: { vi: "e2e", en: "e2e" },
  digital: false,
  highlight: false,
  maxPeople: null,
};

function patchCatalog() {
  copyFileSync(packagesPath, backupPath);
  const data = JSON.parse(readFileSync(packagesPath, "utf8"));
  if (!data.packages.some((p) => p.id === LOOK_PKG.id)) {
    data.packages.push(LOOK_PKG);
    writeFileSync(packagesPath, `${JSON.stringify(data, null, 2)}\n`);
  }
}

function restoreCatalog() {
  if (!existsSync(backupPath)) return;
  copyFileSync(backupPath, packagesPath);
  unlinkSync(backupPath);
}

patchCatalog();
try {
  if (!existsSync(path.join(posRoot, "node_modules"))) {
    execSync("npm ci", { cwd: posRoot, stdio: "inherit" });
  }
  execSync("npm run build", { cwd: posRoot, stdio: "inherit" });
} finally {
  restoreCatalog();
}