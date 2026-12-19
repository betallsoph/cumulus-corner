// One-off fixture generator (run manually after changing assets).
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";

const execFileAsync = promisify(execFile);
const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const e2eDir = join(portalRoot, "e2e", "fixtures");
const staticDir = join(portalRoot, "static", "fixtures");
const lockedE2e = join(e2eDir, "locked");
const lockedStatic = join(staticDir, "locked");
const manifestPath = join(portalRoot, "src", "lib", "fixture-manifest.json");

await mkdir(e2eDir, { recursive: true });
await mkdir(staticDir, { recursive: true });
await mkdir(lockedE2e, { recursive: true });
await mkdir(lockedStatic, { recursive: true });

const manifest = {};

async function writeBoth(relPath, buf) {
  await writeFile(join(e2eDir, relPath), buf);
  await writeFile(join(staticDir, relPath), buf);
  manifest[relPath.replace(/\\/g, "/")] = buf.length;
  return buf.length;
}

async function tinyJpeg(name, w = 48, h = 32, color = { r: 40, g: 120, b: 200 }) {
  return writeBoth(
    name,
    await sharp({ create: { width: w, height: h, channels: 3, background: color } })
      .jpeg({ quality: 40, mozjpeg: true })
      .toBuffer(),
  );
}

function watermarkSvg(w, h) {
  const label = "PREVIEW";
  const tile = `
    <text x="50%" y="50%" fill="rgba(255,255,255,0.82)" font-family="sans-serif" font-size="${Math.max(8, Math.round(Math.min(w, h) * 0.35))}" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(-28 ${w / 2} ${h / 2})">${label}</text>
  `;
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${tile}</svg>`,
  );
}

async function watermarkRaster(inputBuf) {
  const meta = await sharp(inputBuf).metadata();
  const w = meta.width ?? 32;
  const h = meta.height ?? 32;
  const format = meta.format;
  const base = sharp(inputBuf).composite([{ input: watermarkSvg(w, h), blend: "over" }]);
  if (format === "gif") return base.gif().toBuffer();
  if (format === "png") return base.png({ compressionLevel: 9 }).toBuffer();
  return base.jpeg({ quality: 45, mozjpeg: true }).toBuffer();
}

async function watermarkCopy(relPath) {
  const buf = await readFile(join(e2eDir, relPath));
  const out = await watermarkRaster(buf);
  const lockedPath = join("locked", relPath.includes("/") ? relPath.split("/").pop() : relPath);
  await writeBoth(lockedPath, out);
}

const sizes = [];
sizes.push(["photo-a.jpg", await tinyJpeg("photo-a.jpg")]);
sizes.push(["photo-b.jpg", await tinyJpeg("photo-b.jpg", 40, 40, { r: 180, g: 60, b: 60 })]);
sizes.push(["thumb-a.jpg", await tinyJpeg("thumb-a.jpg", 24, 16, { r: 40, g: 120, b: 200 })]);
sizes.push(["thumb-b.jpg", await tinyJpeg("thumb-b.jpg", 20, 20, { r: 180, g: 60, b: 60 })]);
sizes.push(["thumb-c.jpg", await tinyJpeg("thumb-c.jpg", 32, 24, { r: 100, g: 100, b: 140 })]);

const gifBuf = await sharp({
  create: { width: 16, height: 16, channels: 4, background: { r: 220, g: 80, b: 120, alpha: 1 } },
})
  .gif()
  .toBuffer();
sizes.push(["booth.gif", await writeBoth("booth.gif", gifBuf)]);

const clipPath = join(e2eDir, "clip.mp4");
await execFileAsync("ffmpeg", [
  "-y",
  "-hide_banner",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "color=c=0x2a5a9a:s=64x48:d=0.4",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=880:duration=0.4",
  "-c:v",
  "libx264",
  "-preset",
  "veryfast",
  "-crf",
  "32",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-b:a",
  "32k",
  "-movflags",
  "+faststart",
  "-shortest",
  clipPath,
]);
const clipBuf = await readFile(clipPath);
sizes.push(["clip.mp4", await writeBoth("clip.mp4", clipBuf)]);

const lockedClipPath = join(lockedE2e, "clip.mp4");
await execFileAsync("ffmpeg", [
  "-y",
  "-hide_banner",
  "-loglevel",
  "error",
  "-i",
  clipPath,
  "-vf",
  "drawtext=text=PREVIEW:fontsize=14:fontcolor=white@0.85:borderw=1:bordercolor=black@0.5:x=(w-text_w)/2:y=(h-text_h)/2",
  "-c:v",
  "libx264",
  "-preset",
  "veryfast",
  "-crf",
  "32",
  "-pix_fmt",
  "yuv420p",
  "-an",
  "-movflags",
  "+faststart",
  lockedClipPath,
]);
const lockedClipBuf = await readFile(lockedClipPath);
sizes.push(["locked/clip.mp4", await writeBoth("locked/clip.mp4", lockedClipBuf)]);

const qrPng = await sharp({
  create: { width: 32, height: 32, channels: 3, background: { r: 255, g: 255, b: 255 } },
})
  .png({ compressionLevel: 9 })
  .toBuffer();
sizes.push(["vietqr.png", await writeBoth("vietqr.png", qrPng)]);

const zipStub = Buffer.from("PK\x05\x06" + "\x00".repeat(18));
sizes.push(["session.zip", await writeBoth("session.zip", zipStub)]);

for (const name of ["photo-a.jpg", "photo-b.jpg", "thumb-a.jpg", "thumb-b.jpg", "thumb-c.jpg", "booth.gif"]) {
  await watermarkCopy(name);
  const lockedName = `locked/${name}`;
  sizes.push([lockedName, manifest[lockedName]]);
}

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", clipPath]);
await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", lockedClipPath]);

let total = 0;
for (const [name, size] of sizes) {
  total += size;
  console.log(`${name}: ${(size / 1024).toFixed(2)} KB`);
}
console.log(`Manifest: ${manifestPath}`);
console.log(`Total fixture payload (unique): ${(total / 1024).toFixed(2)} KB`);