import { execSync } from "node:child_process";
import { readFile, readdir, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const staffRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(staffRoot, "build");
const viteBin = join(staffRoot, "node_modules/vite/bin/vite.js");

const LIMIT_JS = 120 * 1024;
const LIMIT_CSS = 20 * 1024;
const PROD_API = "/api/payment/staff";
const PROD_PRINT_API = "/api/print/staff";
// The mock servers must not reach a real shop: their banner, and what only the print mock sets.
const MOCK_MARKS = ["Đang chạy thử bằng dữ liệu giả", "__printMock"];

function kb(bytes) {
  return (bytes / 1024).toFixed(1);
}

async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walkFiles(path)));
    else files.push(path);
  }
  return files;
}

function assetRefsFromHtml(html) {
  const js = [];
  const css = [];
  const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
  const importRe = /import\(["']([^"']+\.js)["']\)/g;
  const linkTagRe = /<link\b[^>]*>/gi;
  let m;
  while ((m = scriptRe.exec(html))) js.push(m[1]);
  while ((m = importRe.exec(html))) js.push(m[1]);
  while ((m = linkTagRe.exec(html))) {
    const tag = m[0];
    const href = /href=["']([^"']+)["']/.exec(tag);
    if (!href) continue;
    if (/rel=["']stylesheet["']/.test(tag)) css.push(href[1]);
    if (/rel=["']modulepreload["']/.test(tag)) js.push(href[1]);
  }
  return { js: [...new Set(js)], css: [...new Set(css)] };
}

await rm(outDir, { recursive: true, force: true });

execSync(`"${process.execPath}" "${viteBin}" build`, {
  cwd: staffRoot,
  env: { ...process.env, VITE_STAFF_API: PROD_API, VITE_PRINT_API: PROD_PRINT_API },
  stdio: "inherit",
});

const allFiles = await walkFiles(outDir);
for (const file of allFiles) {
  const buf = await readFile(file);
  const mark = MOCK_MARKS.find((text) => buf.includes(text));
  if (mark) {
    console.error(`Production build contains mock data ("${mark}") in ${file.slice(outDir.length + 1)}`);
    process.exit(1);
  }
}

const html = await readFile(join(outDir, "index.html"), "utf8");
const { js, css } = assetRefsFromHtml(html);

let jsGzip = 0;
let cssGzip = 0;
for (const ref of js) {
  jsGzip += gzipSync(await readFile(join(outDir, ref.replace(/^\.\//, "")))).length;
}
for (const ref of css) {
  cssGzip += gzipSync(await readFile(join(outDir, ref.replace(/^\.\//, "")))).length;
}

console.log(
  `Initial bundle (gzip, VITE_STAFF_API=${PROD_API}, VITE_PRINT_API=${PROD_PRINT_API}): JS ${kb(jsGzip)} KB, CSS ${kb(cssGzip)} KB`,
);

let failed = false;
if (jsGzip > LIMIT_JS) {
  console.error(`JS gzip exceeds ${LIMIT_JS / 1024} KB`);
  failed = true;
}
if (cssGzip > LIMIT_CSS) {
  console.error(`CSS gzip exceeds ${LIMIT_CSS / 1024} KB`);
  failed = true;
}
if (failed) process.exit(1);