import { DownloadApiError, type DownloadApiErrorKind } from "./api.ts";

export function readDownloadApiErrorKind(error: unknown): DownloadApiErrorKind {
  if (error instanceof DownloadApiError) return error.kind;
  if (error && typeof error === "object" && "kind" in error) {
    const kind = String((error as { kind: string }).kind);
    if (kind === "notFound") return "not-found";
    if (kind === "tooMany") return "too-many";
    if (kind === "conflict") return "conflict";
  }
  return "network";
}