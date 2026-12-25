import type { ErrorBody } from "./types.ts";

export type ApiErrorKind =
  | "invalid"
  | "unauthorized"
  | "notFound"
  | "conflict"
  | "network";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** The server's own word for it, when a dialog has to tell two errors of one kind apart. */
  readonly code?: string;

  constructor(kind: ApiErrorKind, message?: string, code?: string) {
    super(message ?? kind);
    this.name = "ApiError";
    this.kind = kind;
    this.code = code;
  }
}

export async function apiErrorFromResponse(res: Response): Promise<ApiError> {
  let body: ErrorBody | null = null;
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* ignore */
  }
  const { message, code } = body?.error ?? {};
  const kinds: Record<number, ApiErrorKind> = {
    400: "invalid",
    401: "unauthorized",
    404: "notFound",
    409: "conflict",
  };
  const kind = kinds[res.status] ?? "network";
  return new ApiError(kind, message ?? (kind === "network" ? `HTTP ${res.status}` : undefined), code);
}
