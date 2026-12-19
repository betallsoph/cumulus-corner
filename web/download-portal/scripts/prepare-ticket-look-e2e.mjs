// Writes a tiny HTML page into the POS dist for look e2e (same CSS as the ticket build).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const posBuild = path.resolve(here, "../../customer-portal/pos/build");
const indexPath = path.join(posBuild, "index.html");

const indexHtml = readFileSync(indexPath, "utf8");
const assetRefs = [...indexHtml.matchAll(/<(link|script)\b[^>]*\b(?:href|src)="([^"]+)"[^>]*>/gi)]
  .map((m) => m[0])
  .filter((tag) => !/\/@vite\//.test(tag))
  .join("\n    ");

const specimenHtml = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    ${assetRefs}
    <title>Look e2e specimens</title>
  </head>
  <body class="roomio-grid-bg">
    <main class="page" style="max-width:30rem;margin:0 auto;padding:16px 20px">
      <button type="button" class="roomio-button" id="look-primary">Primary</button>
      <div class="roomio-card message-card" id="look-card" style="margin-top:16px;padding:14px 16px">
        <p style="margin:0">Card</p>
      </div>
    </main>
  </body>
</html>
`;

writeFileSync(path.join(posBuild, "look-e2e-specimens.html"), specimenHtml, "utf8");