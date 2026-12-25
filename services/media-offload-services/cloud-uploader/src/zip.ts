import { createReadStream } from "node:fs";
import { crc32 } from "node:zlib";

export interface ZipEntry {
  /** Plain ASCII. */
  name: string;
  file: string;
  bytes: number;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const VERSION = 20;

/**
 * An archive of files that are packed already (JPEG, MP4), so they are stored as they are. Every file is
 * read twice, first for its checksum: archives that carry the checksum behind the data do not open in
 * every app. Good up to 4 GB in all, and a visit has at most 2 GB.
 */
export async function* zipOf(entries: ZipEntry[], at: Date): AsyncGenerator<Buffer> {
  const local = new Date(at.getTime() + 7 * 3600_000); // Vietnam time, the archive has no time zone
  const time = (local.getUTCHours() << 11) | (local.getUTCMinutes() << 5) | (local.getUTCSeconds() >> 1);
  const day = (Math.max(0, local.getUTCFullYear() - 1980) << 9) | ((local.getUTCMonth() + 1) << 5) | local.getUTCDate();
  const directory: Buffer[] = [];
  let offset = 0;
  for (const { name, file, bytes } of entries) {
    let crc = 0;
    let read = 0;
    for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
      crc = crc32(chunk, crc);
      read += chunk.length;
    }
    if (read !== bytes) throw new Error(`${name} has ${read} bytes on disk instead of ${bytes}`);
    const label = Buffer.from(name, "ascii");
    // What the header in front of the file and the list at the end have in common.
    const facts = Buffer.alloc(26);
    facts.writeUInt16LE(VERSION, 0);
    facts.writeUInt16LE(time, 6);
    facts.writeUInt16LE(day, 8);
    facts.writeUInt32LE(crc, 10);
    facts.writeUInt32LE(bytes, 14);
    facts.writeUInt32LE(bytes, 18);
    facts.writeUInt16LE(label.length, 22);
    const head = Buffer.concat([number(LOCAL, 4), facts, label]);
    yield head;
    yield* createReadStream(file) as AsyncIterable<Buffer>;
    directory.push(Buffer.concat([number(CENTRAL, 4), number(VERSION, 2), facts, Buffer.alloc(10), number(offset, 4), label]));
    offset += head.length + bytes;
  }
  const list = Buffer.concat(directory);
  yield list;
  yield Buffer.concat([
    number(END, 4), Buffer.alloc(4), number(entries.length, 2), number(entries.length, 2), number(list.length, 4),
    number(offset, 4), Buffer.alloc(2),
  ]);
}

function number(value: number, bytes: 2 | 4): Buffer {
  const out = Buffer.alloc(bytes);
  out.writeUIntLE(value, 0, bytes);
  return out;
}
