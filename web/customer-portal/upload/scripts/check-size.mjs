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
  const refs = new Set();
  const preloadRe = /<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+)["']/gi;
  const preloadRe2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']modulepreload["']/gi;
  const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
  const importRe = /import\s*\(\s*["']([^"']+\.js)["']\s*\)/g;
  let m;
  for (const re of [preloadRe, preloadRe2, scriptRe, importRe]) {
    while ((m = re.exec(html))) refs.add(m[1]);
  }
  return [...refs];
}

function resolveAsset(outRoot, ref) {
  return join(outRoot, ref.replace(/^\//, "").replace(/^\.\//, ""));
}

const htmlRaw = await readFile(join(dist, "index.html"));
const htmlGzip = gzipSync(htmlRaw).length;
const htmlKb = kb(htmlGzip);

const htmlText = htmlRaw.toString("utf8");
let jsRefs = assetRefsFromHtml(htmlText);
if (!jsRefs.length && htmlText.includes("_app/immutable/entry/start")) {
  console.error("size: expected script references in HTML");
  process.exit(1);
}
if (jsRefs.length === 0 || htmlText.includes('src="./upload.js"')) {
  if (!jsRefs.includes("./upload.js")) jsRefs.push("./upload.js");
}
let jsGzip = 0;
for (const ref of jsRefs) {
  jsGzip += gzipSync(await readFile(resolveAsset(dist, ref))).length;
}
const jsKb = kb(jsGzip);

const htmlLimit = BASELINE_HTML_KB * MAX_RATIO;
const jsLimit = BASELINE_JS_KB * MAX_RATIO;

console.log(`Upload page gzip (baseline HTML ${BASELINE_HTML_KB} KB, JS ${BASELINE_JS_KB} KB, max +15%):`);
console.log(`  HTML ${htmlKb.toFixed(2)} KB (limit ${htmlLimit.toFixed(2)} KB)`);
console.log(`  JS   ${jsKb.toFixed(2)} KB (limit ${jsLimit.toFixed(2)} KB)`);
if (jsRefs.length) console.log(`  JS files: ${jsRefs.join(", ")}`);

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