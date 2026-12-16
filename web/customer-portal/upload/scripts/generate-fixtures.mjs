// One-off fixture generator (run manually after changing assets).
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import piexif from "piexifjs";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "e2e", "fixtures");
await mkdir(root, { recursive: true });

async function tinyJpeg(name, w = 48, h = 32, color = { r: 40, g: 120, b: 200 }) {
  const buf = await sharp({ create: { width: w, height: h, channels: 3, background: color } })
    .jpeg({ quality: 40, mozjpeg: true })
    .toBuffer();
  await writeFile(join(root, name), buf);
}

await tinyJpeg("photo-a.jpg");
await tinyJpeg("photo-b.jpg", 40, 40, { r: 180, g: 60, b: 60 });
await tinyJpeg("photo-c.jpg", 36, 52, { r: 90, g: 160, b: 90 });

const orientBase = await sharp({
  create: { width: 5000, height: 3000, channels: 3, background: { r: 210, g: 140, b: 70 } },
})
  .jpeg({ quality: 6, mozjpeg: true })
  .toBuffer();

const exifObj = { "0th": { [piexif.ImageIFD.Orientation]: 6 } };
const exifBytes = piexif.dump(exifObj);
const orient6 = Buffer.from(piexif.insert(exifBytes, orientBase.toString("binary")), "binary");
await writeFile(join(root, "orient6-5000x3000.jpg"), orient6);

await writeFile(join(root, "not-photo.txt"), "This is not an image.\n");
await writeFile(join(root, "bad.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x00, 0xff, 0xd9]));

const files = await import("node:fs/promises").then((fs) => fs.readdir(root));
let total = 0;
for (const f of files) {
  const s = (await import("node:fs/promises").then((fs) => fs.stat(join(root, f)))).size;
  total += s;
  console.log(`${f}: ${(s / 1024).toFixed(1)} KB`);
}
console.log(`Total: ${(total / 1024).toFixed(1)} KB`);