/**
 * Placeholder: parse the share code from the download URL path (`/s/<code>`).
 * Full session bootstrap and API wiring are implemented in later tasks.
 */
export const DOWNLOAD_SESSION_PATH_PREFIX = "/s/";

export function readDownloadSessionCodeFromPathname(
  pathname: string = globalThis.location?.pathname ?? "/",
): string | null {
  if (!pathname.startsWith(DOWNLOAD_SESSION_PATH_PREFIX)) return null;
  const rest = pathname.slice(DOWNLOAD_SESSION_PATH_PREFIX.length);
  const code = rest.split("/").filter(Boolean)[0];
  return code ? decodeURIComponent(code) : null;
}