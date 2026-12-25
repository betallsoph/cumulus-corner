import { readFileSync } from "node:fs";
import path from "node:path";
import { contractsDataDir, type Settings } from "./settings.ts";

export interface Package {
  id: string;
  priceVnd: number;
  maxPeople: number | null;
  [other: string]: unknown;
}
export interface AddonItem {
  id: string;
  priceVnd: number;
  maxPerOrder: number;
  /** Only on a reshoot: how many more shots the customer gets. */
  shots?: number;
  [other: string]: unknown;
}
export interface Catalog {
  packages: { packages: Package[] };
  addons: { items: AddonItem[] };
}

/** Prices come from these files only, never from a page or a booth. */
export function loadCatalog(settings: Settings): Catalog {
  const read = (file: string | null, fallback: string) =>
    JSON.parse(readFileSync(file ?? path.join(contractsDataDir(), fallback), "utf8"));
  const catalog = {
    packages: read(settings.catalog.packagesFile, "packages.json"),
    addons: read(settings.catalog.addonsFile, "addons.json"),
  } as Catalog;
  for (const row of [...catalog.packages.packages, ...catalog.addons.items]) {
    if (!Number.isInteger(row.priceVnd) || row.priceVnd <= 0) throw new Error(`catalog: bad price for "${row.id}"`);
  }
  for (const { id, shots } of catalog.addons.items) {
    if (shots !== undefined && !(Number.isInteger(shots) && shots > 0)) throw new Error(`catalog: bad shots for "${id}"`);
  }
  return catalog;
}
