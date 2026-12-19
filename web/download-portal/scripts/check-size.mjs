// Gzip budget for the download portal shell (initial JS only).
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(portalRoot, "dist");

/** Maximum gzipped size for script assets referenced from the shell HTML. */
const MAX_JS_KB = 35;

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
const htmlText = htmlRaw.toString("utf8");
const jsRefs = assetRefsFromHtml(htmlText);

if (!jsRefs.length) {
  console.error("size: expected script references in HTML");
  process.exit(1);
}

let jsGzip = 0;
for (const ref of jsRefs) {
  jsGzip += gzipSync(await readFile(resolveAsset(dist, ref))).length;
}
const jsKb = kb(jsGzip);

console.log(`Download portal initial JS gzip (limit ${MAX_JS_KB} KB):`);
console.log(`  JS ${jsKb.toFixed(2)} KB`);
if (jsRefs.length) console.log(`  JS files: ${jsRefs.join(", ")}`);

if (jsKb > MAX_JS_KB) {
  console.error(`JS gzip exceeds limit by ${(jsKb - MAX_JS_KB).toFixed(2)} KB`);
  process.exit(1);
}