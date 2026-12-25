import { constants } from "node:fs";
import { copyFile, mkdir, open, readdir, rename, rm, stat, utimes } from "node:fs/promises";
import path from "node:path";

const DAY = 86_400_000;
/** Disks formatted for Windows keep times only to two seconds. */
const SAME_TIME = 2_000;

interface Entry {
  name: string;
  bytes: number;
  time: number;
}

/** Every file below a folder, with its path from there. Files still being written begin with a dot or end in .part. */
async function filesIn(folder: string, below = ""): Promise<Entry[]> {
  const found: Entry[] = [];
  for (const entry of await readdir(path.join(folder, below), { withFileTypes: true })) {
    const name = path.join(below, entry.name);
    if (entry.name.startsWith(".") || entry.name.endsWith(".part")) continue;
    if (entry.isDirectory()) found.push(...(await filesIn(folder, name)));
    else if (entry.isFile()) {
      // The shop goes on while we look: a file may be moved or deleted at any moment.
      const info = await stat(path.join(folder, name)).catch(gone);
      if (info) found.push({ name, bytes: info.size, time: info.mtimeMs });
    }
  }
  return found;
}

function gone(err: NodeJS.ErrnoException): null {
  if (err.code === "ENOENT") return null;
  throw err;
}

async function foldersIn(folder: string): Promise<string[]> {
  const entries = (await readdir(folder, { withFileTypes: true }).catch(gone)) ?? [];
  return entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort();
}

/** A visit is as old as its oldest file, which is the first photo. */
const isOver = (files: Entry[], days: number, now: Date) =>
  files.length > 0 && Math.min(...files.map((f) => f.time)) < now.getTime() - days * DAY;

/** The copy has the same time as the original, so its age stays known, and gets its name only when it is whole. */
async function copy(from: string, to: string, time: number): Promise<void> {
  await mkdir(path.dirname(to), { recursive: true, mode: 0o700 });
  const part = `${to}.part`;
  try {
    // On the same APFS disk this shares the blocks and takes no room.
    await copyFile(from, part, constants.COPYFILE_FICLONE);
    await utimes(part, new Date(time), new Date(time));
    const handle = await open(part, "r");
    await handle.sync().finally(() => handle.close());
    await rename(part, to);
  } catch (err) {
    await rm(part, { force: true });
    throw err;
  }
}

export interface Copied {
  visits: number;
  files: number;
  bytes: number;
}

/**
 * Makes each visit in `to` look exactly like the one in `from`: one folder for each visit, `inside` names the part of
 * it that counts. A visit that is no longer in `from` stays in `to`, or an empty new disk in the Mac would empty the
 * backup too; `removeOld` takes it out when its time is over.
 */
export async function copyVisits(from: string, to: string, options: { days: number; now: Date; inside?: string }): Promise<Copied> {
  const done: Copied = { visits: 0, files: 0, bytes: 0 };
  let trouble: unknown = null;
  for (const visit of await foldersIn(from)) {
    const inside = options.inside ?? "";
    try {
      if (await copyVisit(path.join(from, visit, inside), path.join(to, visit, inside), options, done)) done.visits++;
    } catch (err) {
      // One photo that cannot be read must not keep all others out of the backup.
      trouble ??= err;
    }
  }
  if (trouble) throw trouble;
  return done;
}

async function copyVisit(source: string, target: string, { days, now }: { days: number; now: Date }, done: Copied): Promise<boolean> {
  const files = (await filesIn(source).catch(gone)) ?? [];
  if (files.length === 0 || isOver(files, days, now)) return false;
  const there = new Map(((await filesIn(target).catch(gone)) ?? []).map((f) => [f.name, f]));
  for (const file of files) {
    const old = there.get(file.name);
    there.delete(file.name);
    if (old && old.bytes === file.bytes && Math.abs(old.time - file.time) <= SAME_TIME) continue;
    try {
      await copy(path.join(source, file.name), path.join(target, file.name), file.time);
    } catch (err) {
      // The booth moved or deleted it meanwhile. Every other reason counts: a full disk, a disk pulled out.
      if ((await stat(path.join(source, file.name)).catch(gone)) === null) continue;
      throw err;
    }
    done.files++;
    done.bytes += file.bytes;
  }
  // Above all the notes of what is still to be sent: an old one would send and print a second time.
  for (const name of there.keys()) await rm(path.join(target, name), { force: true });
  return true;
}

/** Takes visits out of the backup once the days a customer's photos may be kept are over, and what a broken-off copy left. */
export async function removeOld(folder: string, days: number, now: Date): Promise<number> {
  let removed = 0;
  for (const visit of await foldersIn(folder)) {
    const files = await filesIn(path.join(folder, visit));
    if (files.length > 0 && !isOver(files, days, now)) continue;
    await rm(path.join(folder, visit), { recursive: true, force: true });
    removed++;
  }
  return removed;
}

/** Puts visits back that the shop no longer has. Never changes a file that is there. */
export async function bringBack(from: string, to: string, options: { days: number; now: Date; wanted: (visit: string) => boolean }): Promise<Copied> {
  const done: Copied = { visits: 0, files: 0, bytes: 0 };
  for (const visit of await foldersIn(from)) {
    const files = await filesIn(path.join(from, visit));
    // The disk may have been in a drawer for a long time.
    if (!options.wanted(visit) || isOver(files, options.days, options.now)) continue;
    let some = false;
    for (const file of files) {
      const target = path.join(to, visit, file.name);
      const [first, ...rest] = file.name.split(path.sep);
      // The booth app has sent it since then. Once more would print it once more.
      const sent = first === "to-send" ? path.join(to, visit, "sent", ...rest) : null;
      if ((await stat(target).catch(gone)) || (sent && (await stat(sent).catch(gone)))) continue;
      await copy(path.join(from, visit, file.name), target, file.time);
      done.files++;
      done.bytes += file.bytes;
      some = true;
    }
    if (some) done.visits++;
  }
  return done;
}
