import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";

const staffRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const posRoot = path.resolve(staffRoot, "../customer-portal/pos");

function read(relFromSrc: string) {
  return readFileSync(path.join(staffRoot, "src", relFromSrc), "utf8");
}

describe("roomio shared files stay in sync with ticket page", () => {
  it("roomio-layout.css matches", () => {
    expect(read("styles/roomio-layout.css")).toBe(
      readFileSync(path.join(posRoot, "src/styles/roomio-layout.css"), "utf8"),
    );
  });
  it("useDocumentTapFeedback.ts matches", () => {
    expect(read("useDocumentTapFeedback.ts")).toBe(
      readFileSync(path.join(posRoot, "src/useDocumentTapFeedback.ts"), "utf8"),
    );
  });
  it("tap-target.ts matches", () => {
    expect(read("tap-target.ts")).toBe(
      readFileSync(path.join(posRoot, "src/tap-target.ts"), "utf8"),
    );
  });
});