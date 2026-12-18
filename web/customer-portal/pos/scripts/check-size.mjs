// Phase 9: production build (VITE_POS_API set), measure initial gzip JS/CSS, block mock strings.
import { execSync } from "node:child_process";
import { readFile, readdir, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const posRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(posRoot, "build");

const LIMIT_JS = 100 * 1024;
const LIMIT_CSS = 15 * 1024;
const PROD_API = "/api/payment/pos";

async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(path)));
    } else {
      files.push(path);
    }
  }
  return files;
}

function hrefFromTag(tag) {
  const m = /href=["']([^"']+)["']/i.exec(tag);
  return m?.[1] ?? null;
}

function assetRefsFromHtml(html) {
  const js = [];
  const css = [];
  const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
  const linkTagRe = /<link\b[^>]*>/gi;
  let m;
  while ((m = scriptRe.exec(html))) js.push(m[1]);
  for (const tag of html.match(linkTagRe) ?? []) {
    const href = hrefFromTag(tag);
    if (!href) continue;
    if (/rel=["']stylesheet["']/i.test(tag)) css.push(href);
    else if (/rel=["']modulepreload["']/i.test(tag)) js.push(href);
  }
  return { js: [...new Set(js)], css: [...new Set(css)] };
}

function resolveAsset(outRoot, ref) {
  const clean = ref.replace(/^\.\//, "");
  return join(outRoot, clean);
}

function kb(bytes) {
  return (bytes / 1024).toFixed(1);
}

await rm(outDir, { recursive: true, force: true });

execSync("npm run build", {
  cwd: posRoot,
  env: { ...process.env, VITE_POS_API: PROD_API },
  stdio: "inherit",
});

const allFiles = await walkFiles(outDir);
for (const file of allFiles) {
  const buf = await readFile(file);
  if (buf.includes("MAU THU")) {
    console.error(
      `Production build still contains mock string "MAU THU" in: ${file.slice(outDir.length + 1)}`,
    );
    process.exit(1);
  }
}

const html = await readFile(join(outDir, "index.html"), "utf8");
const { js, css } = assetRefsFromHtml(html);

function leadingSlashRefsFromHtml(htmlText) {
  const refs = [];
  const attrRe = /(?:\ssrc|\shref)=["'](\/[^"']*)["']/gi;
  let m;
  while ((m = attrRe.exec(htmlText))) refs.push(m[1]);
  return [...new Set(refs)];
}

let failed = false;
for (const ref of leadingSlashRefsFromHtml(html)) {
  console.error(`Production index.html must use relative asset paths, not: ${ref}`);
  failed = true;
}

let jsGzip = 0;
let cssGzip = 0;

for (const ref of js) {
  const path = resolveAsset(outDir, ref);
  const raw = await readFile(path);
  jsGzip += gzipSync(raw).length;
}
for (const ref of css) {
  const path = resolveAsset(outDir, ref);
  const raw = await readFile(path);
  cssGzip += gzipSync(raw).length;
}

console.log(
  `Initial bundle size (gzip, VITE_POS_API=${PROD_API}): JS ${kb(jsGzip)} KB, CSS ${kb(cssGzip)} KB`,
);
console.log(`  JS files: ${js.join(", ") || "(none)"}`);
console.log(`  CSS files: ${css.join(", ") || "(none)"}`);

if (jsGzip > LIMIT_JS) {
  console.error(`JS gzip ${kb(jsGzip)} KB exceeds 100 KB limit`);
  failed = true;
}
if (cssGzip > LIMIT_CSS) {
  console.error(`CSS gzip ${kb(cssGzip)} KB exceeds 15 KB limit`);
  failed = true;
}

if (failed) process.exit(1);