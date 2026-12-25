/** An error the caller is meant to see: HTTP status plus a code from shared-contracts. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export const invalidRequest = (message: string) => new ApiError(400, "invalid_request", message);
export const visitNotFound = () => new ApiError(404, "visit_not_found", "no such visit of this booth");
export const tooLarge = (message: string) => new ApiError(413, "request_too_large", message);
