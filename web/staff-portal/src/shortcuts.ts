import type { StaffAction } from "./orders.ts";

export type ShortcutHandlers = {
  focusSearch: () => void;
  openManual: () => void;
  moveSelection: (delta: number) => void;
  activateSelection: () => void;
  closeDialog: () => void;
};

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
}

export function attachShortcuts(handlers: ShortcutHandlers): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target)) return;
    if (e.key === "/") {
      e.preventDefault();
      handlers.focusSearch();
    } else if (e.key === "n" || e.key === "N") {
      e.preventDefault();
      handlers.openManual();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      handlers.moveSelection(-1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      handlers.moveSelection(1);
    } else if (e.key === "Enter") {
      handlers.activateSelection();
    } else if (e.key === "Escape") {
      handlers.closeDialog();
    }
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}

export function actionTitle(action: StaffAction): string {
  return action;
}