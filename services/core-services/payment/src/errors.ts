/** An error the caller is meant to see: HTTP status plus a code from shared-contracts. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSec: number | null;

  constructor(status: number, code: string, message: string, retryAfterSec: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export const invalidRequest = (message: string) => new ApiError(400, "invalid_request", message);
export const orderNotFound = () => new ApiError(404, "order_not_found", "order not found");
export const sessionNotFound = () => new ApiError(404, "session_not_found", "not a session of this booth");
export const invalidState = (message: string) => new ApiError(409, "invalid_state", message);
export const noOpenShift = () => new ApiError(409, "no_open_shift", "open a shift before collecting cash");
