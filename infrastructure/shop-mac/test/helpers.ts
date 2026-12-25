import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TestContext } from "node:test";
import { Places } from "../src/places.ts";

export const DAY = 86_400_000;

export function scratch(t: TestContext): string {
  const dir = mkdtempSync(path.join(tmpdir(), "shop-mac-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function scratchShop(t: TestContext): Places {
  const places = new Places(path.join(scratch(t), "cumulus-shop"));
  places.prepare();
  return places;
}

/** A file with a time of its own, and the folders it needs. */
export function put(file: string, text: string, time: Date): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  utimesSync(file, time, time);
}
