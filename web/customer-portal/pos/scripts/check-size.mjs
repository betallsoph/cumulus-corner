// Giai đoạn 9: dựng bản production (có VITE_POS_API), đo gzip JS/CSS ban đầu, chặn code giả.
import { execSync } from "node:child_process";
import { readFile, readdir, rm, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const posRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(posRoot, ".dist-prod-check");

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

function assetRefsFromHtml(html) {
  const js = [];
  const css = [];
  const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
  const linkRe = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi;
  const preloadRe =
    /<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+)["']/gi;
  let m;
  while ((m = scriptRe.exec(html))) js.push(m[1]);
  while ((m = linkRe.exec(html))) css.push(m[1]);
  while ((m = preloadRe.exec(html))) js.push(m[1]);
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

execSync("npx vite build --outDir .dist-prod-check", {
  cwd: posRoot,
  env: { ...process.env, VITE_POS_API: PROD_API },
  stdio: "inherit",
});

const allFiles = await walkFiles(outDir);
for (const file of allFiles) {
  const buf = await readFile(file);
  if (buf.includes("MAU THU")) {
    console.error(
      `Bản production còn chuỗi "MAU THU" (code giả) trong: ${file.slice(outDir.length + 1)}`,
    );
    process.exit(1);
  }
}

const html = await readFile(join(outDir, "index.html"), "utf8");
const { js, css } = assetRefsFromHtml(html);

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
  `Dung lượng ban đầu (gzip, VITE_POS_API=${PROD_API}): JS ${kb(jsGzip)} KB, CSS ${kb(cssGzip)} KB`,
);
console.log(`  JS tệp: ${js.join(", ") || "(không có)"}`);
console.log(`  CSS tệp: ${css.join(", ") || "(không có)"}`);

let failed = false;
if (jsGzip > LIMIT_JS) {
  console.error(`JS gzip ${kb(jsGzip)} KB vượt giới hạn 100 KB`);
  failed = true;
}
if (cssGzip > LIMIT_CSS) {
  console.error(`CSS gzip ${kb(cssGzip)} KB vượt giới hạn 15 KB`);
  failed = true;
}

if (failed) process.exit(1);