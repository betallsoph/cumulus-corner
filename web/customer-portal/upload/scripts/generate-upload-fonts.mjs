#!/usr/bin/env node
/**
 * Subset Google Sans OTFs from the POS kiosk into Latin + Vietnamese WOFF2
 * for the upload page. Requires: pip install fonttools brotli
 *
 * Usage (from web/customer-portal/upload):
 *   node scripts/generate-upload-fonts.mjs
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const uploadRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const posOtfDir = join(uploadRoot, "..", "pos", "static", "fonts", "GoogleSansOTF");
const outDir = join(uploadRoot, "static", "fonts");

/** Max total bytes for generated WOFF2 files on the upload page. */
const MAX_TOTAL_BYTES = 120 * 1024;

/**
 * Latin + Vietnamese coverage aligned with Google Fonts latin/vietnamese subsets.
 * @see https://github.com/googlefonts/gftools
 */
const SUBSET_UNICODES = [
  "U+0000-00FF",
  "U+0131",
  "U+0152-0153",
  "U+02BB-02BC",
  "U+02C6",
  "U+02DA",
  "U+02DC",
  "U+0304",
  "U+0308",
  "U+0329",
  "U+0102-0103",
  "U+0110-0111",
  "U+0128-0129",
  "U+0168-0169",
  "U+01A0-01A1",
  "U+01AF-01B0",
  "U+0300-0301",
  "U+0303-0304",
  "U+0306-0307",
  "U+0308-0309",
  "U+030B-030C",
  "U+0312",
  "U+0323",
  "U+0326",
  "U+1EA0-1EF9",
  "U+2000-206F",
  "U+20AC",
  "U+20AB",
  "U+2122",
  "U+2191",
  "U+2193",
  "U+2212",
  "U+2215",
  "U+FEFF",
  "U+FFFD",
].join(",");

/** Weights used on the upload page look CSS: 400 body, 700 emphasis. */
const WEIGHTS = [
  { source: "GoogleSans-Regular.otf", out: "GoogleSans-Regular.woff2", weight: 400 },
  { source: "GoogleSans-Bold.otf", out: "GoogleSans-Bold.woff2", weight: 700 },
];

const subsetArgs = [
  "-m",
  "fontTools.subset",
  "--unicodes=" + SUBSET_UNICODES,
  "--flavor=woff2",
  "--layout-features=*",
  "--glyph-names",
  "--symbol-cmap",
  "--notdef-glyph",
  "--notdef-outline",
  "--recommended-glyphs",
];

mkdirSync(outDir, { recursive: true });

const py = process.env.PYTHON ?? "python3";
const sizes = [];

for (const { source, out, weight } of WEIGHTS) {
  const input = join(posOtfDir, source);
  const output = join(outDir, out);
  const args = [...subsetArgs, input, "--output-file=" + output];
  const result = spawnSync(py, args, { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    console.error(
      "\nInstall fonttools: python3 -m pip install fonttools brotli",
    );
    process.exit(1);
  }
  const bytes = statSync(output).size;
  sizes.push({ out, weight, bytes, source: input });
  console.log(`${out} (weight ${weight}): ${bytes} bytes`);
}

const total = sizes.reduce((n, f) => n + f.bytes, 0);
console.log(`Total WOFF2: ${total} bytes (limit ${MAX_TOTAL_BYTES})`);
if (total > MAX_TOTAL_BYTES) {
  console.error("Generated fonts exceed the upload page size budget.");
  process.exit(1);
}