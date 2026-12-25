/** The files of a visit, as written in shared-contracts/api/media.md section 2. */
export type Kind = "print" | "photo" | "gif" | "video";

export interface FileType {
  kind: Kind;
  contentType: string;
  /** Whether the first bytes of a file are really of this type. */
  fits(start: Buffer): boolean;
}

const startsWith = (...bytes: number[]) => (start: Buffer) => bytes.every((b, i) => start[i] === b);

const TYPES: Record<string, FileType> = {
  png: { kind: "print", contentType: "image/png", fits: startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) },
  jpg: { kind: "photo", contentType: "image/jpeg", fits: startsWith(0xff, 0xd8, 0xff) },
  gif: { kind: "gif", contentType: "image/gif", fits: (s) => /^GIF8[79]a$/.test(s.toString("latin1", 0, 6)) },
  mp4: { kind: "video", contentType: "video/mp4", fits: (s) => s.toString("latin1", 4, 8) === "ftyp" },
};
/** How many bytes `fits` looks at. */
export const START_BYTES = 12;

export const NAME = /^(sheet-[1-9][0-9]?\.png|photo-[1-9][0-9]?\.jpg|gif-[1-9][0-9]?\.gif|video-[1-9][0-9]?\.mp4)$/;
export const CODE = /^[A-Za-z0-9_-]{22}$/;

export const MAX_FILE_BYTES = 200 * 1024 * 1024;
export const MAX_FILES = 60;
export const MAX_VISIT_BYTES = 2 * 1024 * 1024 * 1024;

export function typeOf(name: string): FileType | null {
  return NAME.test(name) ? TYPES[name.slice(name.lastIndexOf(".") + 1)]! : null;
}

const ORDER: Kind[] = ["print", "photo", "gif", "video"];

/** Prints first, then photos, GIFs and videos, each by its number: "photo-2" before "photo-10". */
export function byKindAndNumber(a: string, b: string): number {
  const place = (name: string) => ORDER.indexOf(typeOf(name)!.kind) * 1000 + Number(/\d+/.exec(name)![0]);
  return place(a) - place(b);
}
