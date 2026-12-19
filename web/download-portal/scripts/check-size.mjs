// Gzip budget for /s/<code> session pages (initial JS and CSS).
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(portalRoot, "dist");
const SESSION_SHELL = join(dist, "index.html");
const ROUTE_ID = "/s/[code]";

/** Maximum gzipped size for script assets on /s/<code>. */
const MAX_JS_KB = 35;
/** Maximum gzipped size for stylesheet assets on /s/<code>. */
const MAX_CSS_KB = 15;

function kb(bytes) {
  return bytes / 1024;
}

function assetRefsFromHtml(html) {
  const refs = new Set();
  const preloadRe = /<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+)["']/gi;
  const preloadRe2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']modulepreload["']/gi;
  const scriptRe = /<script[^>]+src=["']([^"']+\.js)["'][^>]*>/gi;
  const importRe = /import\s*\(\s*["']([^"']+\.js)["']\s*\)/g;
  const staticImportRe = /import\s*[\s\S]*?from\s*["']([^"']+\.js)["']/g;
  let m;
  for (const re of [preloadRe, preloadRe2, scriptRe, importRe, staticImportRe]) {
    while ((m = re.exec(html))) refs.add(m[1]);
  }
  return [...refs];
}

function cssRefsFromHtml(html) {
  const refs = new Set();
  const linkRe = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi;
  const linkRe2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']stylesheet["']/gi;
  let m;
  for (const re of [linkRe, linkRe2]) {
    while ((m = re.exec(html))) refs.add(m[1]);
  }
  return [...refs];
}

function inlineCssFromHtml(html) {
  const blocks = [];
  const styleRe = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRe.exec(html))) blocks.push(m[1]);
  return blocks.length ? blocks.join("\n") : null;
}

function resolveAsset(outRoot, ref) {
  return join(outRoot, ref.replace(/^\//, "").replace(/^\.\//, ""));
}

function importsFromJs(source) {
  const refs = new Set();
  const patterns = [
    /from\s*["']([^"']+\.js)["']/g,
    /import\s*\(\s*["']([^"']+\.js)["']\s*\)/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(source))) refs.add(m[1]);
  }
  return [...refs];
}

async function loadManifest() {
  const path = join(portalRoot, ".svelte-kit", "output", "client", ".vite", "manifest.json");
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
}

function manifestImports(manifest, key) {
  const chunk = manifest[key];
  if (!chunk) return [];
  const out = [];
  if (chunk.file) out.push(`/_app/immutable/${chunk.file.replace(/^_app\/immutable\//, "")}`);
  if (chunk.imports) {
    for (const id of chunk.imports) {
      if (id.endsWith(".js") || manifest[id]?.file) out.push(...manifestImports(manifest, id));
    }
  }
  return out;
}

function routeNodeKey(manifest) {
  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.name === "nodes/3" || key.includes("nodes/3")) return key;
  }
  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.src?.includes("s/[code]/+page.svelte")) return key;
  }
  return null;
}

async function collectSessionJsRefs(htmlText) {
  const refs = new Set(assetRefsFromHtml(htmlText));
  const hasKit = htmlText.includes("_app/immutable/entry/start");

  const downloadRef = refs.has("/download.js")
    ? "/download.js"
    : refs.has("./download.js") || htmlText.includes("./download.js")
      ? "./download.js"
      : htmlText.includes("/download.js")
        ? "/download.js"
        : null;
  if (downloadRef) {
    refs.add(downloadRef);
    const downloadPath = resolveAsset(dist, downloadRef);
    try {
      const source = await readFile(downloadPath, "utf8");
      const queue = importsFromJs(source);
      while (queue.length) {
        const rel = queue.pop();
        if (!rel || refs.has(rel)) continue;
        refs.add(rel);
        const nested = resolveAsset(dist, rel);
        try {
          queue.push(...importsFromJs(await readFile(nested, "utf8")));
        } catch {
          // leaf module
        }
      }
    } catch {
      console.error("size: missing dist/download.js (run npm run build)");
      process.exit(1);
    }
  }

  if (hasKit) {
    const manifest = await loadManifest();
    if (!manifest) {
      console.error("size: kit client still in shell but vite manifest is missing");
      process.exit(1);
    }
    const start = manifest["node_modules/@sveltejs/kit/src/runtime/client/entry.js"];
    const clientEntry = manifest["node_modules/@sveltejs/kit/src/runtime/client/client-entry.js"];
    for (const chunk of [start, clientEntry]) {
      if (chunk?.file) refs.add(`/_app/immutable/${chunk.file}`);
    }
    const routeKey = routeNodeKey(manifest);
    if (routeKey) {
      for (const ref of manifestImports(manifest, routeKey)) refs.add(ref);
    }
    const appKey = ".svelte-kit/generated/build/client-optimized/app.js";
    const layoutKey = ".svelte-kit/generated/build/client-optimized/nodes/0.js";
    for (const key of [appKey, layoutKey, routeKey].filter(Boolean)) {
      for (const ref of manifestImports(manifest, key)) refs.add(ref);
    }
  }

  for (const ref of [...refs]) {
    if (ref.startsWith("/_app/")) refs.add(ref);
    else if (!ref.startsWith(".") && !ref.startsWith("/")) refs.add(`/_app/immutable/chunks/${ref}`);
  }

  return [...refs];
}

const htmlRaw = await readFile(SESSION_SHELL);
const htmlText = htmlRaw.toString("utf8");
const jsRefs = await collectSessionJsRefs(htmlText);
const cssRefs = cssRefsFromHtml(htmlText);

if (!jsRefs.length) {
  console.error("size: expected script references for /s/<code> shell");
  process.exit(1);
}

let jsGzip = 0;
const measured = [];
for (const ref of jsRefs) {
  const filePath = resolveAsset(dist, ref);
  let bytes;
  try {
    bytes = await readFile(filePath);
  } catch {
    console.error(`size: missing asset ${ref} (${filePath})`);
    process.exit(1);
  }
  jsGzip += gzipSync(bytes).length;
  measured.push(ref);
}
const jsKb = kb(jsGzip);

let cssGzip = 0;
const cssMeasured = [];
const inlineCss = inlineCssFromHtml(htmlText);
if (inlineCss) {
  cssGzip = gzipSync(Buffer.from(inlineCss, "utf8")).length;
  cssMeasured.push("inline <style> in shell");
} else if (cssRefs.length) {
  for (const ref of cssRefs) {
    const filePath = resolveAsset(dist, ref);
    let bytes;
    try {
      bytes = await readFile(filePath);
    } catch {
      console.error(`size: missing CSS asset ${ref} (${filePath})`);
      process.exit(1);
    }
    cssGzip += gzipSync(bytes).length;
    cssMeasured.push(ref);
  }
} else {
  console.error("size: expected inline or linked stylesheets for /s/<code> shell");
  process.exit(1);
}
const cssKb = kb(cssGzip);

console.log(`Download portal /s/<code> initial JS gzip (limit ${MAX_JS_KB} KB):`);
console.log(`  shell ${SESSION_SHELL}`);
console.log(`  route ${ROUTE_ID}`);
console.log(`  JS ${jsKb.toFixed(2)} KB`);
console.log(`  JS files: ${measured.join(", ")}`);
console.log(`Download portal /s/<code> initial CSS gzip (limit ${MAX_CSS_KB} KB):`);
console.log(`  CSS ${cssKb.toFixed(2)} KB`);
console.log(`  CSS files: ${cssMeasured.join(", ")}`);

if (jsKb > MAX_JS_KB) {
  console.error(`JS gzip exceeds limit by ${(jsKb - MAX_JS_KB).toFixed(2)} KB`);
  process.exit(1);
}

if (cssKb > MAX_CSS_KB) {
  console.error(`CSS gzip exceeds limit by ${(cssKb - MAX_CSS_KB).toFixed(2)} KB`);
  process.exit(1);
}