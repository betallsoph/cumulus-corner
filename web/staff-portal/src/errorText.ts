import { ApiError } from "./api/errors.ts";
import { copy } from "./copy.ts";

/**
 * What went wrong, for the line inside a dialog. `own` holds the words of this dialog for some
 * server codes or error kinds.
 */
export function errorText(e: unknown, own: Record<string, string> = {}): string {
  if (!(e instanceof ApiError)) return copy.errorRetry;
  const said = own[e.code ?? ""] ?? own[e.kind];
  if (said) return said;
  switch (e.kind) {
    case "invalid":
      return copy.errorInvalid;
    case "unauthorized":
      return copy.unauthorized;
    case "notFound":
      return copy.errorNotFound;
    case "conflict":
      return copy.errorConflict;
    default:
      return copy.errorRetry;
  }
}
