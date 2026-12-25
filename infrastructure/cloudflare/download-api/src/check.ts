/**
 * Checks on what the shop sends. Workers may not compile JSON Schema at run time, so the rules of
 * shared-contracts/schemas/media.schema.json are written out here; a test compares the two.
 */
import { invalidRequest } from "./errors.ts";

export type Kind = "print" | "photo" | "gif" | "video";

export interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;
}
export interface CloudFile {
  name: string;
  kind: Kind;
  contentType: string;
  width: number;
  height: number;
  bytes: number;
  thumb: { bytes: number };
  preview: { bytes: number };
}
export interface UploadRequest {
  files: CloudFile[];
  zip: { bytes: number };
}

const NAME = /^(sheet|photo|gif|video)-[1-9][0-9]?\.(png|jpg|gif|mp4)$/;
const TYPES: Record<string, { ending: string; kind: Kind; contentType: string }> = {
  sheet: { ending: "png", kind: "print", contentType: "image/png" },
  photo: { ending: "jpg", kind: "photo", contentType: "image/jpeg" },
  gif: { ending: "gif", kind: "gif", contentType: "image/gif" },
  video: { ending: "mp4", kind: "video", contentType: "video/mp4" },
};
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const MAX_FILES = 60;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalidRequest("not an object");
  for (const key of keys) if (!Object.hasOwn(value, key)) throw invalidRequest(`${key} is missing`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw invalidRequest("there is a field too many");
  return value as Record<string, unknown>;
}
function whole(value: unknown, name: string, max: number): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > max) throw invalidRequest(`${name} is wrong`);
  return value as number;
}
const size = (value: unknown, name: string) => ({
  bytes: whole(object(value, ["bytes"]).bytes, `${name}.bytes`, Number.MAX_SAFE_INTEGER),
});

export function readVisit(body: unknown): CloudVisit {
  const v = object(body, ["boothNumber", "lang", "shotAt", "digitalIncluded"]);
  if (v.lang !== "vi" && v.lang !== "en") throw invalidRequest("lang is wrong");
  if (typeof v.shotAt !== "string" || !DATE_TIME.test(v.shotAt) || Number.isNaN(Date.parse(v.shotAt))) {
    throw invalidRequest("shotAt is wrong");
  }
  if (typeof v.digitalIncluded !== "boolean") throw invalidRequest("digitalIncluded is wrong");
  return {
    boothNumber: whole(v.boothNumber, "boothNumber", 1000),
    lang: v.lang,
    shotAt: v.shotAt,
    digitalIncluded: v.digitalIncluded,
  };
}

export function readUploads(body: unknown): UploadRequest {
  const { files, zip } = object(body, ["files", "zip"]);
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) throw invalidRequest("files is wrong");
  const read = files.map(readFile);
  if (new Set(read.map((f) => f.name)).size !== read.length) throw invalidRequest("a file is listed twice");
  return { files: read, zip: size(zip, "zip") };
}

function readFile(value: unknown): CloudFile {
  const f = object(value, ["name", "kind", "contentType", "width", "height", "bytes", "thumb", "preview"]);
  const [, word, ending] = NAME.exec(typeof f.name === "string" ? f.name : "") ?? [];
  const type = word ? TYPES[word]! : null;
  if (!type || type.ending !== ending) throw invalidRequest("a file name is wrong");
  if (f.kind !== type.kind || f.contentType !== type.contentType) throw invalidRequest("a file is not what its name says");
  return {
    name: f.name as string,
    kind: type.kind,
    contentType: type.contentType,
    width: whole(f.width, "width", 100_000),
    height: whole(f.height, "height", 100_000),
    bytes: whole(f.bytes, "bytes", MAX_FILE_BYTES),
    thumb: size(f.thumb, "thumb"),
    preview: size(f.preview, "preview"),
  };
}
