// Subset Google Sans from the ticket (POS) page OTFs into self-hosted WOFF2 for /s/<code>.
// Requires: pip install fonttools brotli (pyftsubset on PATH).
import { execFile } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(portalRoot, "..", "..");
const posOtfDir = join(
  repoRoot,
  "web",
  "customer-portal",
  "pos",
  "static",
  "fonts",
  "GoogleSansOTF",
);
const outDir = join(portalRoot, "static", "fonts");

/** Latin + Vietnamese (covers download-page vi/en copy and common punctuation). */
const UNICODES =
  "U+0000-00FF,U+0100-024F,U+1E00-1EFF,U+0300-036F," +
  "U+2000-206F,U+2070-209F,U+20A0-20CF,U+2100-214F,U+2150-218F,U+2190-21FF," +
  "U+2C60-2C7F,U+2DE0-2DFF,U+A720-A7FF,U+FB00-FB4F";

/** Ticket page loads 400 / 500 / 700; download page ships two files (400 + 500) within 120 KB. */
const WEIGHTS = [
  { file: "GoogleSans-Regular.otf", out: "GoogleSans-Regular.woff2", weight: 400 },
  { file: "GoogleSans-Medium.otf", out: "GoogleSans-Medium.woff2", weight: 500 },
];

const MAX_TOTAL_BYTES = 120 * 1024;

async function subsetOne(srcName, outName) {
  const src = join(posOtfDir, srcName);
  const dest = join(outDir, outName);
  const args = [
    src,
    `--output-file=${dest}`,
    "--flavor=woff2",
    "--layout-features=*",
    "--glyph-names",
    "--symbol-cmap",
    "--legacy-cmap",
    "--notdef-glyph",
    "--notdef-outline",
    `--unicodes=${UNICODES}`,
  ];
  await execFileAsync("pyftsubset", args);
  return stat(dest);
}

await mkdir(outDir, { recursive: true });

let total = 0;
const results = [];
for (const { file, out, weight } of WEIGHTS) {
  const st = await subsetOne(file, out);
  total += st.size;
  results.push({ out, weight, bytes: st.size });
}

console.log("Google Sans WOFF2 (Latin + Vietnamese subset):");
for (const r of results) {
  console.log(`  ${r.out}  weight ${r.weight}  ${r.bytes} bytes`);
}
console.log(`  total ${total} bytes (limit ${MAX_TOTAL_BYTES})`);
console.log(`  source OTF dir: ${posOtfDir}`);
console.log(`  output dir: ${outDir}`);

if (total > MAX_TOTAL_BYTES) {
  console.error(`Font total exceeds ${MAX_TOTAL_BYTES} bytes`);
  process.exit(1);
}