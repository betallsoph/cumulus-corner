// Gzip size budget for the static upload page (HTML includes inlined CSS).
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const uploadRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(uploadRoot, "dist");

/** README baseline (KB) — fail when gzip grows more than 15%. */
const BASELINE_HTML_KB = 2.7;
const BASELINE_JS_KB = 5.4;
const MAX_RATIO = 1.15;

function kb(bytes) {
  return bytes / 1024;
}

function assetRefsFromHtml(html) {
  const js = [];
  const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
  let m;
  while ((m = scriptRe.exec(html))) js.push(m[1]);
  return [...new Set(js)];
}

function resolveAsset(outRoot, ref) {
  return join(outRoot, ref.replace(/^\.\//, ""));
}

const htmlRaw = await readFile(join(dist, "index.html"));
const htmlGzip = gzipSync(htmlRaw).length;
const htmlKb = kb(htmlGzip);

const { js } = { js: assetRefsFromHtml(htmlRaw.toString("utf8")) };
let jsGzip = 0;
for (const ref of js) {
  jsGzip += gzipSync(await readFile(resolveAsset(dist, ref))).length;
}
const jsKb = kb(jsGzip);

const htmlLimit = BASELINE_HTML_KB * MAX_RATIO;
const jsLimit = BASELINE_JS_KB * MAX_RATIO;

console.log(`Upload page gzip (baseline HTML ${BASELINE_HTML_KB} KB, JS ${BASELINE_JS_KB} KB, max +15%):`);
console.log(`  HTML ${htmlKb.toFixed(2)} KB (limit ${htmlLimit.toFixed(2)} KB)`);
console.log(`  JS   ${jsKb.toFixed(2)} KB (limit ${jsLimit.toFixed(2)} KB)`);
if (js.length) console.log(`  JS files: ${js.join(", ")}`);

let failed = false;
if (htmlKb > htmlLimit) {
  console.error(`HTML gzip exceeds limit by ${(htmlKb - htmlLimit).toFixed(2)} KB`);
  failed = true;
}
if (jsKb > jsLimit) {
  console.error(`JS gzip exceeds limit by ${(jsKb - jsLimit).toFixed(2)} KB`);
  failed = true;
}

if (failed) process.exit(1);