// Inline CSS, attach download.js, and use the /s/__ shell as SPA fallback index.
import { copyFile, readFile, rm, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDownloadApi = String(process.env.PUBLIC_DOWNLOAD_API ?? "").trim();
const distFixtures = join(root, "dist", "fixtures");
const downloadJs = join(root, "dist", "download.js");
const previewClient = join(root, ".svelte-kit", "output", "client", "download.js");
const shellHtml = join(root, "dist", "s", "__.html");
const distIndex = join(root, "dist", "index.html");
const previewShell = join(root, ".svelte-kit", "output", "prerendered", "pages", "s", "__.html");

/** Root-absolute so /s/<code> pages load JS from /download.js, not /s/download.js. */
const DOWNLOAD_SCRIPT = '<script type="module" src="/download.js"></script>';

const KIT_BOOT_RE =
  /\s*<script>\s*\{[\s\S]*?__sveltekit[\s\S]*?kit\.start\([\s\S]*?<\/script>\s*/;

async function inlineStyles(html, cssRoot, htmlDir) {
  const linkRe = /<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi;
  const links = [...html.matchAll(linkRe)].filter((m) => m[0].includes("stylesheet"));
  if (links.length === 0) return html;
  let out = html;
  for (const match of links) {
    const href = match[1];
    const cssPath = href.startsWith("/")
      ? join(cssRoot, href.replace(/^\//, ""))
      : join(htmlDir, href);
    const css = await readFile(cssPath, "utf8");
    out = out.replace(match[0], `<style>${css}</style>`);
  }
  return out;
}

async function finalizeHtml(indexPath, { cssRoot, injectDownloadOnly }) {
  let html = await readFile(indexPath, "utf8");
  if (!injectDownloadOnly) {
    html = await inlineStyles(html, cssRoot, dirname(indexPath));
    html = html.replace(KIT_BOOT_RE, "\n");
    for (const ref of [...html.matchAll(/<link[^>]+rel=["']modulepreload["'][^>]*>/gi)]) {
      html = html.replace(ref[0], "");
    }
  }
  html = html.replace(
    /<script type="module" src=["']\.\/download\.js["']><\/script>\s*/g,
    "",
  );
  if (!html.includes('src="/download.js"')) {
    html = html.replace("</body>", `    ${DOWNLOAD_SCRIPT}\n  </body>`);
  }
  await writeFile(indexPath, html);
}

if (publicDownloadApi) {
  await rm(distFixtures, { recursive: true, force: true });
  console.log("removed dist/fixtures (PUBLIC_DOWNLOAD_API is set)");
}

await copyFile(downloadJs, previewClient);
console.log("copied dist/download.js → .svelte-kit/output/client/download.js");

let shell = await readFile(shellHtml, "utf8");
shell = await inlineStyles(shell, join(root, "dist"), dirname(shellHtml));
shell = shell.replace(KIT_BOOT_RE, "\n");
for (const ref of [...shell.matchAll(/<link[^>]+rel=["']modulepreload["'][^>]*>/gi)]) {
  shell = shell.replace(ref[0], "");
}
shell = shell.replace(
  /<script type="module" src=["']\.\/download\.js["']><\/script>\s*/g,
  "",
);
if (!shell.includes('src="/download.js"')) {
  shell = shell.replace("</body>", `    ${DOWNLOAD_SCRIPT}\n  </body>`);
}
await writeFile(distIndex, shell);
console.log("finalized dist/index.html from /s/__ shell");

await finalizeHtml(previewShell, { cssRoot: join(root, ".svelte-kit", "output", "client"), injectDownloadOnly: true }).catch(
  () => undefined,
);