// Foreground static server for Playwright e2e (serves Vite dist/ with SPA fallback).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
};

function parseArgs(argv) {
  let host = "127.0.0.1";
  let port = 4322;
  let root = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--host" && argv[i + 1]) host = argv[++i];
    else if (argv[i] === "--port" && argv[i + 1]) port = Number(argv[++i]);
    else if (argv[i] === "--root" && argv[i + 1]) root = argv[++i];
  }
  return { host, port, root };
}

const { host, port, root } = parseArgs(process.argv);
const distRoot = normalize(root);

const FALLBACK_CANDIDATES = ["index.html", "200.html"];

function resolveFilePath(urlPath) {
  let rel = decodeURIComponent(urlPath);
  if (rel === "/") rel = "/index.html";
  else if (rel.endsWith("/")) rel += "index.html";

  const filePath = normalize(join(distRoot, rel));
  if (!filePath.startsWith(distRoot)) return null;
  return filePath;
}

async function fileExists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveFallbackPath() {
  for (const name of FALLBACK_CANDIDATES) {
    const p = join(distRoot, name);
    if (await fileExists(p)) return p;
  }
  return null;
}

async function sendFile(res, filePath) {
  const body = await readFile(filePath);
  const type = MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, { "Content-Type": type });
  res.end(body);
}

const fallbackPath = await resolveFallbackPath();

const server = createServer(async (req, res) => {
  const filePath = resolveFilePath(new URL(req.url ?? "/", "http://local").pathname);
  if (!filePath) {
    res.writeHead(403);
    res.end();
    return;
  }

  try {
    const info = await stat(filePath);
    const path = info.isDirectory() ? join(filePath, "index.html") : filePath;
    await sendFile(res, path);
  } catch {
    if (fallbackPath) {
      await sendFile(res, fallbackPath);
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(port, host, () => {
  process.stdout.write(`Serving dist/ at http://${host}:${port}/\n`);
});