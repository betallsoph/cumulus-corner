import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";

const staffRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const posRoot = path.resolve(staffRoot, "../customer-portal/pos");

function read(relFromSrc: string) {
  return readFileSync(path.join(staffRoot, "src", relFromSrc), "utf8");
}

function normalizeBlock(source: string): string {
  return source
    .split("\n")
    .map((line) => line.trim())
    .join("\n");
}

function hoverActionSelectorBlock(source: string): string {
  const start = source.indexOf("const HOVER_ACTION_SELECTOR");
  if (start < 0) throw new Error("missing HOVER_ACTION_SELECTOR");
  const end = source.indexOf(";", start) + 1;
  return normalizeBlock(source.slice(start, end));
}

function bounceTouchTargetBlock(source: string): string {
  const start = source.indexOf("function bounceTouchTarget");
  if (start < 0) throw new Error("missing bounceTouchTarget");
  let depth = 0;
  let started = false;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") {
      depth++;
      started = true;
    } else if (source[i] === "}") {
      depth--;
      if (started && depth === 0) {
        return normalizeBlock(source.slice(start, i + 1));
      }
    }
  }
  throw new Error("unclosed bounceTouchTarget");
}

/** Pointer/hover/bounce handlers shared between staff runtime and POS Svelte module. */
function listenerCore(source: string): string {
  const start = source.indexOf("function handlePointerDown");
  if (start < 0) throw new Error("missing handlePointerDown");
  const cleanupEnd = source.indexOf(
    "removeEventListener('animationend', handleAnimationEnd);",
  );
  if (cleanupEnd < 0) throw new Error("missing animationend cleanup");
  const sliceEnd = source.indexOf("};", cleanupEnd) + 2;
  return normalizeBlock(source.slice(start, sliceEnd));
}

function tapFeedbackSharedBehavior(source: string): string {
  return [
    hoverActionSelectorBlock(source),
    bounceTouchTargetBlock(source),
    listenerCore(source),
  ].join("\n\n");
}

describe("roomio shared files stay in sync with ticket page", () => {
  it("roomio-layout.css matches", () => {
    expect(read("styles/roomio-layout.css")).toBe(
      readFileSync(path.join(posRoot, "src/styles/roomio-layout.css"), "utf8"),
    );
  });

  it("document-tap-feedback-runtime.ts matches POS listener logic (Svelte ticket module)", () => {
    const staffShipped = read("document-tap-feedback-runtime.ts");
    const posTapFeedback = readFileSync(
      path.join(posRoot, "src/documentTapFeedback.ts"),
      "utf8",
    );

    expect(staffShipped).toContain("attachDocumentTapFeedback");
    expect(staffShipped).not.toMatch(/\breact\b/i);
    expect(posTapFeedback).toContain("installDocumentTapFeedback");
    expect(posTapFeedback).not.toMatch(/\breact\b/i);

    expect(staffShipped).not.toBe(posTapFeedback);

    expect(hoverActionSelectorBlock(staffShipped)).toBe(
      hoverActionSelectorBlock(posTapFeedback),
    );
    expect(bounceTouchTargetBlock(staffShipped)).toBe(
      bounceTouchTargetBlock(posTapFeedback),
    );
    expect(listenerCore(staffShipped)).toBe(listenerCore(posTapFeedback));
    expect(tapFeedbackSharedBehavior(staffShipped)).toBe(
      tapFeedbackSharedBehavior(posTapFeedback),
    );
  });

  it("tap-target.ts matches", () => {
    expect(read("tap-target.ts")).toBe(
      readFileSync(path.join(posRoot, "src/tap-target.ts"), "utf8"),
    );
  });
});