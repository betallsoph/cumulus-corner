// One-off fixture generator (run manually after changing assets).
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const e2eDir = join(portalRoot, "e2e", "fixtures");
const staticDir = join(portalRoot, "static", "fixtures");

await mkdir(e2eDir, { recursive: true });
await mkdir(staticDir, { recursive: true });

async function tinyJpeg(name, w = 48, h = 32, color = { r: 40, g: 120, b: 200 }) {
  const buf = await sharp({ create: { width: w, height: h, channels: 3, background: color } })
    .jpeg({ quality: 40, mozjpeg: true })
    .toBuffer();
  const path = join(e2eDir, name);
  await writeFile(path, buf);
  await writeFile(join(staticDir, name), buf);
  return buf.length;
}

async function tinyThumb(name, w, h, color) {
  return tinyJpeg(name, w, h, color);
}

const sizes = [];
sizes.push(["photo-a.jpg", await tinyJpeg("photo-a.jpg")]);
sizes.push(["photo-b.jpg", await tinyJpeg("photo-b.jpg", 40, 40, { r: 180, g: 60, b: 60 })]);
sizes.push(["thumb-a.jpg", await tinyThumb("thumb-a.jpg", 24, 16, { r: 40, g: 120, b: 200 })]);
sizes.push(["thumb-b.jpg", await tinyThumb("thumb-b.jpg", 20, 20, { r: 180, g: 60, b: 60 })]);
sizes.push(["thumb-c.jpg", await tinyThumb("thumb-c.jpg", 32, 24, { r: 100, g: 100, b: 140 })]);

const gifBuf = await sharp({
  create: { width: 16, height: 16, channels: 4, background: { r: 220, g: 80, b: 120, alpha: 1 } },
})
  .gif()
  .toBuffer();
for (const dir of [e2eDir, staticDir]) {
  await writeFile(join(dir, "booth.gif"), gifBuf);
}
sizes.push(["booth.gif", gifBuf.length]);

// Minimal valid MP4 (ftyp + empty mdat).
const clipMp4 = Buffer.from(
  "000000186674797069736F3520000000206D646174" +
    "00000008667265656D6F6F76000000086D646174",
  "hex",
);
for (const dir of [e2eDir, staticDir]) {
  await writeFile(join(dir, "clip.mp4"), clipMp4);
}
sizes.push(["clip.mp4", clipMp4.length]);

const qrPng = await sharp({
  create: { width: 32, height: 32, channels: 3, background: { r: 255, g: 255, b: 255 } },
})
  .png({ compressionLevel: 9 })
  .toBuffer();
for (const dir of [e2eDir, staticDir]) {
  await writeFile(join(dir, "vietqr.png"), qrPng);
}
sizes.push(["vietqr.png", qrPng.length]);

const zipStub = Buffer.from("PK\x05\x06" + "\x00".repeat(18));
for (const dir of [e2eDir, staticDir]) {
  await writeFile(join(dir, "session.zip"), zipStub);
}
sizes.push(["session.zip", zipStub.length]);

let total = 0;
for (const [name, size] of sizes) {
  total += size;
  console.log(`${name}: ${(size / 1024).toFixed(2)} KB`);
}
console.log(`Total fixture payload (unique): ${(total / 1024).toFixed(2)} KB`);