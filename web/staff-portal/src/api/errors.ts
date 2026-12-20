import type { ErrorBody } from "./types.ts";

export type ApiErrorKind =
  | "invalid"
  | "unauthorized"
  | "notFound"
  | "conflict"
  | "network";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(kind: ApiErrorKind, message?: string) {
    super(message ?? kind);
    this.name = "ApiError";
    this.kind = kind;
  }
}

export async function apiErrorFromResponse(res: Response): Promise<ApiError> {
  let body: ErrorBody | null = null;
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* ignore */
  }
  const msg = body?.error?.message;
  if (res.status === 400) return new ApiError("invalid", msg);
  if (res.status === 401) return new ApiError("unauthorized", msg);
  if (res.status === 404) return new ApiError("notFound", msg);
  const code = body?.error?.code;
  if (res.status === 409) {
    if (code === "shift_already_open" || code === "no_open_shift" || code === "invalid_state") {
      return new ApiError("conflict", msg);
    }
    return new ApiError("conflict", msg);
  }
  return new ApiError("network", msg ?? `HTTP ${res.status}`);
}