import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type { FastifyBaseLogger } from "fastify";
import sharp, { type Sharp } from "sharp";
import type { Kind } from "./files.ts";

const run = promisify(execFile);

/** Long sides, see shared-contracts/api/media.md section 3. */
const THUMB_SIDE = 640;
const PREVIEW_SIDE = 1280;
/** The font comes with the service: on a server without fonts the watermark would silently be empty. */
const FONT = path.resolve(import.meta.dirname, "../assets/GoogleSans-Medium.otf");

// One picture at a time on one core. The booths and the payments share this machine.
sharp.concurrency(1);
sharp.cache(false);

export interface Made {
  /** Size of the original the way it is looked at, turned upright. */
  width: number;
  height: number;
  thumb: Buffer;
  preview: Buffer;
}

export class Pictures {
  readonly #mark: Buffer;
  readonly #ffmpeg: string | null;
  readonly #log: FastifyBaseLogger;

  private constructor(mark: Buffer, ffmpeg: string | null, log: FastifyBaseLogger) {
    this.#mark = mark;
    this.#ffmpeg = ffmpeg;
    this.#log = log;
  }

  static async create(text: string, ffmpeg: string | null, log: FastifyBaseLogger): Promise<Pictures> {
    if (ffmpeg) {
      await run(ffmpeg, ["-version"]).catch(() => {
        log.warn({ ffmpeg }, "ffmpeg does not run: videos will show a plain card instead of a still picture");
      });
    }
    return new Pictures(await watermark(text), ffmpeg, log);
  }

  /** `file` is the original on disk. Never fails because of what is in it: an unreadable file gets a plain card. */
  async make(file: string, kind: Kind): Promise<Made> {
    try {
      // Of a GIF this reads the first picture.
      const source = kind === "video" ? await this.#still(file) : file;
      const { autoOrient } = await sharp(source).metadata();
      return await this.#from(() => sharp(source, { failOn: "error" }).autoOrient(), autoOrient);
    } catch (err) {
      this.#log.warn({ err, kind }, "a file could not be read, its preview is a plain card");
      const size = { width: 1280, height: 960 };
      return this.#from(() => sharp({ create: { ...size, channels: 3, background: "#9aa5a0" } }), size);
    }
  }

  async #from(open: () => Sharp, size: { width: number; height: number }): Promise<Made> {
    const smaller = (side: number) =>
      open().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).flatten({ background: "white" });
    const thumb = await smaller(THUMB_SIDE).jpeg({ quality: 80 }).toBuffer();
    const { data, info } = await smaller(PREVIEW_SIDE).raw().toBuffer({ resolveWithObject: true });
    // The mark repeats over the whole picture, so cutting off an edge does not get rid of it.
    const mark = await sharp(this.#mark).resize({ width: Math.max(8, Math.round(Math.min(info.width, info.height) * 0.6)) }).toBuffer();
    const preview = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
      .composite([{ input: mark, tile: true }])
      .jpeg({ quality: 70 })
      .toBuffer();
    return { ...size, thumb, preview };
  }

  async #still(file: string): Promise<Buffer> {
    if (!this.#ffmpeg) throw new Error("no ffmpeg");
    // One second in, because the first picture is often dark; from the start when the video is shorter than that.
    for (const at of ["1", "0"]) {
      const { stdout } = await run(
        this.#ffmpeg,
        ["-nostdin", "-v", "error", "-ss", at, "-i", file, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"],
        { encoding: "buffer", maxBuffer: 100 * 1024 * 1024, timeout: 60_000, killSignal: "SIGKILL" },
      );
      if (stdout.length > 0) return stdout;
    }
    throw new Error("the video has no picture");
  }
}

/** One tile of slanted text, white with a dark edge so that it shows on light and dark pictures. */
async function watermark(text: string): Promise<Buffer> {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const letters = (color: string) =>
    sharp({ text: { text: `<span foreground="${color}">${escaped}</span>`, font: "Google Sans Medium 96", fontfile: FONT, rgba: true, dpi: 144 } })
      .png().toBuffer({ resolveWithObject: true });
  const [white, black] = [await letters("#ffffffb0"), await letters("#00000070")];
  const { channels } = await sharp(white.data).stats();
  if (!channels[3] || channels[3].max < 100) throw new Error("the watermark text came out empty, so previews would be unprotected");
  const { width, height } = white.info;
  const gap = Math.round(height * 0.6);
  const flat = await sharp({
    create: { width: width + 2 * gap, height: height + 2 * gap, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: black.data, left: gap + 3, top: gap + 3 }, { input: white.data, left: gap, top: gap }])
    .png().toBuffer();
  return sharp(flat).rotate(-25, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}
