import { randomBytes } from "node:crypto";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

/** A finished file that is not in its place yet. */
export interface Parked {
  file: string;
  bytes: number;
}

/**
 * The folder with the photos:
 *
 *   tmp/                          files still arriving; emptied at every start
 *   visits/<id>/original/<name>   as the booth sent them
 *   visits/<id>/thumb/<name>.jpg
 *   visits/<id>/preview/<name>.jpg
 *   visits/<id>/all.zip
 *
 * A file gets its real name only when all of it is safely on the disk, so a power cut never leaves half a
 * photo that looks like a whole one.
 */
export class Disk {
  readonly #tmp: string;
  readonly #visits: string;

  private constructor(dir: string) {
    this.#tmp = path.join(dir, "tmp");
    this.#visits = path.join(dir, "visits");
  }

  static async open(dir: string): Promise<Disk> {
    const disk = new Disk(path.resolve(dir));
    await rm(disk.#tmp, { recursive: true, force: true });
    await mkdir(disk.#tmp, { recursive: true });
    await mkdir(disk.#visits, { recursive: true });
    return disk;
  }

  original = (visit: string, name: string) => path.join(this.#visits, visit, "original", name);
  thumb = (visit: string, name: string) => path.join(this.#visits, visit, "thumb", `${name}.jpg`);
  preview = (visit: string, name: string) => path.join(this.#visits, visit, "preview", `${name}.jpg`);
  zip = (visit: string) => path.join(this.#visits, visit, "all.zip");

  /** Writes to a temporary file and waits until the disk really has it. */
  async park(source: AsyncIterable<Uint8Array> | Iterable<Uint8Array>): Promise<Parked> {
    const file = path.join(this.#tmp, randomBytes(12).toString("hex"));
    // Opened before anything can go wrong, or a source that fails at once leaves an empty file behind.
    const handle = await open(file, "wx");
    try {
      const out = handle.createWriteStream({ flush: true });
      await pipeline(source, out);
      return { file, bytes: out.bytesWritten };
    } catch (err) {
      await rm(file, { force: true });
      throw err;
    }
  }

  async discard(parked: Parked): Promise<void> {
    await rm(parked.file, { force: true });
  }

  async place(parked: Parked, target: string): Promise<void> {
    const dir = path.dirname(target);
    const made = await mkdir(dir, { recursive: true });
    await rename(parked.file, target);
    // A new name is safe only once the folder that holds it is written too, up to the first folder that was there before.
    for (let at = dir; ; at = path.dirname(at)) {
      await syncDir(at);
      if (!made || at === path.dirname(made)) break;
    }
  }

  async save(source: AsyncIterable<Uint8Array> | Iterable<Uint8Array>, target: string): Promise<number> {
    const parked = await this.park(source);
    await this.place(parked, target);
    return parked.bytes;
  }

  /** Null when the file is not there. */
  async size(file: string): Promise<number | null> {
    try {
      return (await stat(file)).size;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  /** Only a copy of the originals, and as large as all of them together. */
  async removeZip(visit: string): Promise<void> {
    await rm(this.zip(visit), { force: true });
  }

  async removeVisit(visit: string): Promise<void> {
    await rm(path.join(this.#visits, visit), { recursive: true, force: true });
  }
}

async function syncDir(dir: string): Promise<void> {
  const handle = await open(dir, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}
