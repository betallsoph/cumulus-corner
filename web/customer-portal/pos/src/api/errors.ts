// HTTP error mapping per plan §8.1

import type { ErrorBody } from "./types.ts";

export type ApiErrorKind =
  | "invalid"
  | "unauthorized"
  | "notFound"
  | "paymentOffline"
  | "repeatCodeNotUsable"
  | "tooManyAttempts"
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
  if (res.status === 404) {
    const body = (await res.json().catch(() => null)) as ErrorBody | null;
    return new ApiError(
      body?.error?.code === "repeat_code_not_usable" ? "repeatCodeNotUsable" : "notFound",
    );
  }
  if (res.status === 429) return new ApiError("tooManyAttempts");
  if (res.status === 503) {
    const body = (await res.json().catch(() => null)) as ErrorBody | null;
    if (body?.error?.code === "payment_offline") {
      return new ApiError("paymentOffline");
    }
    return new ApiError("network");
  }
  let body: ErrorBody | null = null;
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* ignore */
  }
  if (body?.error?.code === "payment_offline") {
    return new ApiError("paymentOffline");
  }
  return new ApiError("network", `HTTP ${res.status}`);
}