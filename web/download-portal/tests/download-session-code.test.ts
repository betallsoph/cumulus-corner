import { describe, expect, it } from "vitest";
import {
  DOWNLOAD_SESSION_PATH_PREFIX,
  readDownloadSessionCodeFromPathname,
} from "../src/lib/download-session-code.ts";

describe("readDownloadSessionCodeFromPathname", () => {
  it("returns null outside /s/", () => {
    expect(readDownloadSessionCodeFromPathname("/")).toBeNull();
    expect(readDownloadSessionCodeFromPathname("/upload")).toBeNull();
  });

  it("parses a code segment", () => {
    expect(readDownloadSessionCodeFromPathname(`${DOWNLOAD_SESSION_PATH_PREFIX}abc123`)).toBe(
      "abc123",
    );
    expect(readDownloadSessionCodeFromPathname(`${DOWNLOAD_SESSION_PATH_PREFIX}abc123/`)).toBe(
      "abc123",
    );
  });

  it("decodes URI components", () => {
    expect(readDownloadSessionCodeFromPathname(`${DOWNLOAD_SESSION_PATH_PREFIX}ab%2Fc`)).toBe(
      "ab/c",
    );
  });
});