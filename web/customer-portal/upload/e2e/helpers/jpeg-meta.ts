import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const uploadRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const script = path.join(uploadRoot, "scripts", "jpeg-meta.mjs");

export type JpegMeta = {
  format: string;
  width: number;
  height: number;
  orientation: number;
  hasExif: boolean;
  exifHasGps: boolean;
};

/** Read JPEG metadata in a fresh Node process (avoids Node 22.17 ESM + sharp + Playwright). */
export async function readJpegMeta(body: Buffer): Promise<JpegMeta> {
  const dir = await mkdtemp(path.join(tmpdir(), "cc-upload-e2e-"));
  const file = path.join(dir, "probe.jpg");
  try {
    await writeFile(file, body);
    const { stdout } = await execFileAsync(process.execPath, [script, file], {
      cwd: uploadRoot,
      maxBuffer: 1024 * 1024,
    });
    return JSON.parse(stdout) as JpegMeta;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}