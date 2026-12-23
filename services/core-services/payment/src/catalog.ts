import { readFileSync } from "node:fs";
import path from "node:path";
import { contractsDataDir, type Settings } from "./settings.ts";

export interface Package {
  id: string;
  priceVnd: number;
  maxPeople: number | null;
  reshootPriceVnd: number;
  [other: string]: unknown;
}
export interface AddonItem {
  id: string;
  priceVnd: number;
  maxPerOrder: number;
  [other: string]: unknown;
}
export interface Catalog {
  packages: { packages: Package[] };
  addons: { items: AddonItem[] };
}

export function findPackage(catalog: Catalog, id: string): Package {
  const found = catalog.packages.packages.find((p) => p.id === id);
  if (!found) throw new Error(`catalog: package "${id}" was sold but is no longer in the file`);
  return found;
}

/** Prices come from these files only, never from a page or a booth. */
export function loadCatalog(settings: Settings): Catalog {
  const read = (file: string | null, fallback: string) =>
    JSON.parse(readFileSync(file ?? path.join(contractsDataDir(), fallback), "utf8"));
  const catalog = {
    packages: read(settings.catalog.packagesFile, "packages.json"),
    addons: read(settings.catalog.addonsFile, "addons.json"),
  } as Catalog;
  const checkPrice = (id: string, price: number) => {
    if (!Number.isInteger(price) || price <= 0) throw new Error(`catalog: bad price for "${id}"`);
  };
  for (const row of [...catalog.packages.packages, ...catalog.addons.items]) checkPrice(row.id, row.priceVnd);
  for (const row of catalog.packages.packages) checkPrice(row.id, row.reshootPriceVnd);
  return catalog;
}
