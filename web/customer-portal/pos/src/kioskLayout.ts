import type { Properties } from "csstype";

/** One screen fits iPad frame (incl. mock banner) — no global.css edits. */
export const kioskShellStyle = {
  height: "100dvh",
  maxHeight: "100dvh",
  overflow: "hidden",
} satisfies Properties;

export const kioskMainStyle = {
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minHeight: 0,
  overflow: "hidden",
} satisfies Properties;

export const kioskScreenStyle = {
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minHeight: 0,
  overflow: "hidden",
  padding: "10px 16px 12px",
} satisfies Properties;

export const kioskScreenFooterStyle = {
  marginTop: "auto",
  flexShrink: 0,
  paddingTop: "8px",
} satisfies Properties;

export const mockBannerStyle = {
  position: "fixed",
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 50,
} satisfies Properties;