// Isolated sharp metadata for e2e (Node 22.17 + Playwright trips semver if sharp loads in the test worker).
import { readFileSync } from "node:fs";
import sharp from "sharp";

const path = process.argv[2];
if (!path) {
  console.error("usage: node scripts/jpeg-meta.mjs <jpeg-file>");
  process.exit(2);
}

const buf = readFileSync(path);
const meta = await sharp(buf).metadata();
const payload = {
  format: meta.format,
  width: meta.width,
  height: meta.height,
  orientation: meta.orientation ?? 1,
  hasExif: Boolean(meta.exif),
  exifHasGps: meta.exif ? /GPS/i.test(meta.exif.toString("latin1")) : false,
};
process.stdout.write(JSON.stringify(payload));