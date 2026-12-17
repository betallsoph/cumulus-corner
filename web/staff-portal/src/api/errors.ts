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
  if (res.status === 400) return new ApiError("invalid");
  if (res.status === 401) return new ApiError("unauthorized");
  if (res.status === 404) return new ApiError("notFound");
  if (res.status === 409) return new ApiError("conflict");
  let body: ErrorBody | null = null;
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* ignore */
  }
  if (body?.error?.code === "invalid_state") return new ApiError("conflict");
  return new ApiError("network", `HTTP ${res.status}`);
}