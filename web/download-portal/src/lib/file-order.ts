import type { DownloadFile, DownloadFileKind } from "./types.ts";

const KIND_ORDER: Record<DownloadFileKind, number> = {
  print: 0,
  photo: 1,
  gif: 2,
  video: 3,
};

export function sortDownloadFiles(files: DownloadFile[]): DownloadFile[] {
  return [...files].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}