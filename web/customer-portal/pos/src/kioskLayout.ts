import type { CSSProperties } from "react";

/** One screen fits iPad frame (incl. mock banner) — no global.css edits. */
export const kioskShellStyle: CSSProperties = {
  height: "100dvh",
  maxHeight: "100dvh",
  overflow: "hidden",
};

export const kioskMainStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minHeight: 0,
  overflow: "hidden",
};

export const kioskScreenStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minHeight: 0,
  overflow: "hidden",
  padding: "10px 16px 12px",
};

export const kioskScreenFooterStyle: CSSProperties = {
  marginTop: "auto",
  flexShrink: 0,
  paddingTop: 8,
};

export const mockBannerStyle: CSSProperties = {
  position: "static",
  order: -1,
  flexShrink: 0,
  zIndex: 1,
};