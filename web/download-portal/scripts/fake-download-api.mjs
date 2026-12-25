// Contract fake API for Playwright (PUBLIC_DOWNLOAD_API → http://127.0.0.1:<port>/download).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtureRoot = normalize(join(portalRoot, "e2e", "fixtures"));
const manifest = JSON.parse(
  await readFile(join(portalRoot, "src", "lib", "fixture-manifest.json"), "utf8"),
);

const DEFAULT_PORT = 4323;
const API_PREFIX = "/download";
const UNLOCK_AMOUNT = 10_000;
const PROCESSING_MS = 8_000;
const AUTO_PAY_MS = 5_000;

const KNOWN = new Set(["ready", "processing", "locked", "expired", "toomany", "offline", "counter", "closing"]);

let offlineSessionFailed = false;

function parseArgs(argv) {
  let host = "127.0.0.1";
  let port = DEFAULT_PORT;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--host" && argv[i + 1]) host = argv[++i];
    else if (argv[i] === "--port" && argv[i + 1]) port = Number(argv[++i]);
  }
  return { host, port };
}

const processingFirstSeen = new Map();
const unlockedCodes = new Set();
const payments = new Map();

function cors(res, origin = "*") {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
}

function json(res, status, body) {
  cors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function empty(res, status) {
  cors(res);
  res.writeHead(status);
  res.end();
}

function fixtureUrl(host, port, fileName, lockedPreview = false) {
  const rel = lockedPreview ? `locked/${fileName}` : fileName;
  return `http://${host}:${port}/fixtures/${rel}`;
}

function fixtureBytes(fileName, lockedPreview = false) {
  const key = lockedPreview ? `locked/${fileName}` : fileName;
  return manifest[key] ?? 0;
}

function sessionTimes() {
  const shotAt = new Date(Date.now() - 12 * 60_000).toISOString();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  return { shotAt, expiresAt };
}

function sampleFiles(host, port, lockedPreview) {
  return [
    {
      id: "print-1",
      kind: "print",
      url: fixtureUrl(host, port, "photo-a.jpg", lockedPreview),
      thumbUrl: fixtureUrl(host, port, "thumb-a.jpg", lockedPreview),
      width: 48,
      height: 32,
      bytes: fixtureBytes("photo-a.jpg", lockedPreview),
      contentType: "image/jpeg",
      fileName: "print.jpg",
    },
    {
      id: "photo-1",
      kind: "photo",
      url: fixtureUrl(host, port, "photo-b.jpg", lockedPreview),
      thumbUrl: fixtureUrl(host, port, "thumb-b.jpg", lockedPreview),
      width: 40,
      height: 40,
      bytes: fixtureBytes("photo-b.jpg", lockedPreview),
      contentType: "image/jpeg",
      fileName: "photo.jpg",
    },
    {
      id: "gif-1",
      kind: "gif",
      url: fixtureUrl(host, port, "booth.gif", lockedPreview),
      thumbUrl: fixtureUrl(host, port, "booth.gif", lockedPreview),
      width: 16,
      height: 16,
      bytes: fixtureBytes("booth.gif", lockedPreview),
      contentType: "image/gif",
      fileName: "booth.gif",
    },
    {
      id: "video-1",
      kind: "video",
      url: fixtureUrl(host, port, "clip.mp4", lockedPreview),
      thumbUrl: fixtureUrl(host, port, "thumb-c.jpg", lockedPreview),
      width: 64,
      height: 48,
      bytes: fixtureBytes("clip.mp4", lockedPreview),
      contentType: "video/mp4",
      fileName: "clip.mp4",
    },
  ];
}

/** What the cloud really sends while a visit is locked: one picture per file, also for GIF and video. */
function lockedStills(host, port) {
  return sampleFiles(host, port, true).map((file) => {
    const url = fixtureUrl(host, port, "photo-b.jpg", true);
    return { ...file, url, thumbUrl: url, bytes: fixtureBytes("photo-b.jpg", true), contentType: "image/jpeg" };
  });
}

function readySession(host, port) {
  const files = sampleFiles(host, port, false);
  const zipBytes = files.reduce((n, f) => n + f.bytes, 0) + 200;
  return {
    status: "ready",
    ...sessionTimes(),
    boothNumber: 3,
    lang: "vi",
    files,
    zip: { url: fixtureUrl(host, port, "session.zip"), bytes: zipBytes },
    unlock: null,
  };
}

function markPaid(paymentId) {
  const rec = payments.get(paymentId);
  if (!rec || rec.paidAt != null) return;
  rec.paidAt = Date.now();
  if (rec.timer) clearTimeout(rec.timer);
  unlockedCodes.add(rec.code);
}

function assertRouteCode(code, res) {
  if (code === "toomany") {
    empty(res, 429);
    return false;
  }
  if (!KNOWN.has(code)) {
    empty(res, 404);
    return false;
  }
  return true;
}

function getSession(code, host, port, res) {
  if (!assertRouteCode(code, res)) return;
  if (code === "offline") {
    if (!offlineSessionFailed) {
      offlineSessionFailed = true;
      return empty(res, 503);
    }
    return json(res, 200, readySession(host, port));
  }
  if (code === "expired") {
    return json(res, 200, {
      status: "expired",
      ...sessionTimes(),
      boothNumber: 3,
      lang: null,
      files: [],
      zip: null,
      unlock: null,
    });
  }
  if (unlockedCodes.has(code) || code === "ready") {
    return json(res, 200, readySession(host, port));
  }
  if (code === "processing") {
    if (!processingFirstSeen.has(code)) processingFirstSeen.set(code, Date.now());
    if (Date.now() - processingFirstSeen.get(code) >= PROCESSING_MS) {
      return json(res, 200, readySession(host, port));
    }
    return json(res, 200, {
      status: "processing",
      ...sessionTimes(),
      boothNumber: 3,
      lang: "en",
      files: [],
      zip: null,
      unlock: null,
    });
  }
  // "counter": nothing can be bought on the page. "closing": that changes while the page is open.
  if (code === "locked" || code === "counter" || code === "closing") {
    return json(res, 200, {
      status: "locked",
      ...sessionTimes(),
      boothNumber: 3,
      lang: "vi",
      files: code === "counter" ? lockedStills(host, port) : sampleFiles(host, port, true),
      zip: null,
      unlock: code === "counter" ? null : { amount: UNLOCK_AMOUNT, currency: "VND" },
    });
  }
  empty(res, 404);
}

function startUnlock(code, host, port, res) {
  if (!assertRouteCode(code, res)) return;
  if (code === "counter" || code === "closing") return empty(res, 503);
  if (code !== "locked" || unlockedCodes.has(code)) return empty(res, 409);
  const paymentId = `pay-${Math.random().toString(36).slice(2, 11)}`;
  const createdAt = Date.now();
  const timer = setTimeout(() => markPaid(paymentId), AUTO_PAY_MS);
  payments.set(paymentId, { code, createdAt, paidAt: null, timer });
  json(res, 200, {
    paymentId,
    amount: UNLOCK_AMOUNT,
    qrImageUrl: fixtureUrl(host, port, "vietqr.png"),
    bank: {
      bankName: "Mock Bank",
      accountNumber: "1234567890",
      accountName: "CUMULUS CORNER",
      transferNote: `UNLOCK ${code.toUpperCase()}`,
    },
    expiresAt: new Date(createdAt + 15 * 60_000).toISOString(),
  });
}

function resetTestState() {
  processingFirstSeen.clear();
  unlockedCodes.clear();
  payments.clear();
  offlineSessionFailed = false;
}

function unlockStatus(code, paymentId, res) {
  if (!assertRouteCode(code, res)) return;
  const rec = payments.get(paymentId);
  if (!rec || rec.code !== code) return empty(res, 404);
  if (rec.paidAt != null) return json(res, 200, { status: "paid" });
  if (Date.now() - rec.createdAt > 15 * 60_000) return json(res, 200, { status: "expired" });
  json(res, 200, { status: "pending" });
}

const MIME = {
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".zip": "application/zip",
};

async function serveFixture(req, res, host, port) {
  const url = new URL(req.url ?? "/", `http://${host}:${port}`);
  const rel = decodeURIComponent(url.pathname.slice("/fixtures/".length));
  const filePath = normalize(join(fixtureRoot, rel));
  if (!filePath.startsWith(fixtureRoot)) return empty(res, 403);
  try {
    const body = await readFile(filePath);
    cors(res);
    res.writeHead(200, { "Content-Type": MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    empty(res, 404);
  }
}

const { host, port } = parseArgs(process.argv);

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", `http://${host}:${port}`);
  const path = url.pathname;
  const method = req.method ?? "GET";

  if (path === "/health") {
    cors(res);
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("ok");
    return;
  }

  if (path === "/test/reset" && method === "POST") {
    resetTestState();
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (path.startsWith("/fixtures/")) {
    await serveFixture(req, res, host, port);
    return;
  }

  if (!path.startsWith(API_PREFIX)) {
    empty(res, 404);
    return;
  }

  const parts = path.slice(API_PREFIX.length).split("/").filter(Boolean);

  if (method === "GET" && parts[0] === "download-sessions" && parts.length === 2) {
    getSession(decodeURIComponent(parts[1]), host, port, res);
    return;
  }

  if (method === "POST" && parts[0] === "download-sessions" && parts[2] === "unlock" && parts.length === 3) {
    startUnlock(decodeURIComponent(parts[1]), host, port, res);
    return;
  }

  if (
    method === "GET" &&
    parts[0] === "download-sessions" &&
    parts[2] === "unlock" &&
    parts.length === 4
  ) {
    unlockStatus(decodeURIComponent(parts[1]), decodeURIComponent(parts[3]), res);
    return;
  }

  empty(res, 404);
});

server.listen(port, host, () => {
  process.stdout.write(`Fake download API at http://${host}:${port}${API_PREFIX}\n`);
});