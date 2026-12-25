import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pino } from "pino";
import sharp, { type Region } from "sharp";
import { Pictures } from "../src/pictures.ts";
import { media } from "./helpers.ts";

const log = pino({ level: "silent" });

test("the watermark covers every part of a preview, also of a narrow strip, and never the thumbnail", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "pictures-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const pictures = await Pictures.create("Cumulus Corner", null, log);
  for (const [width, height] of [[3000, 2000], [600, 1800], [200, 200]] as const) {
    const file = path.join(dir, "flat.png");
    await sharp({ create: { width, height, channels: 3, background: "#808080" } }).png().toFile(file);
    const { thumb, preview } = await pictures.make(file, "print");
    const { width: w, height: h } = await sharp(preview).metadata();
    const spread = async (picture: Buffer, area?: Region) => {
      const { channels } = await sharp(area ? await sharp(picture).extract(area).png().toBuffer() : picture).stats();
      return channels[0]!.max - channels[0]!.min;
    };
    assert.ok((await spread(thumb)) < 5, "a flat picture stays flat");
    for (const x of [0, 1]) {
      for (const y of [0, 1]) {
        const area = { left: x * (w >> 1), top: y * (h >> 1), width: w >> 1, height: h >> 1 };
        assert.ok((await spread(preview, area)) > 60, `${width}x${height}, corner ${x} ${y}`);
      }
    }
  }
});

test("a still picture comes out of a video, also out of one shorter than a second", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "pictures-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = path.join(dir, "v.mp4");
  writeFileSync(file, media.video());
  const { execFileSync } = await import("node:child_process");
  const short = path.join(dir, "short.mp4");
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-t", "0.3", short]);
  const pictures = await Pictures.create("Cumulus Corner", "ffmpeg", log);
  for (const video of [file, short]) {
    const made = await pictures.make(video, "video");
    assert.deepEqual([made.width, made.height], [640, 360]);
  }
});

test("a watermark that cannot be drawn stops the start", async () => {
  await assert.rejects(Pictures.create(" ", null, log));
});
