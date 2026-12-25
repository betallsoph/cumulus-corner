import type { StaffApi } from "./types.ts";
import { httpStaffApi } from "./client.ts";
import { httpPrintApi, type PrintApi } from "./print.ts";

const address = (value: string | undefined) => value?.trim() || undefined;

export function staffApiBase(): string | undefined {
  return address(import.meta.env.VITE_STAFF_API);
}

/** Runs `load` once, also when several callers ask at the same time. A failed load may be tried again. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null;
  return () => {
    running ??= load().catch((e: unknown) => {
      running = null;
      throw e;
    });
    return running;
  };
}

export const loadStaffApi: () => Promise<StaffApi> = once(async () => {
  const base = staffApiBase();
  if (base) return httpStaffApi(base);
  const { createMockStaffApi } = await import("./mock/staff-mock.ts");
  return createMockStaffApi();
});

/**
 * Null means this board shows no printing: a real board without a print address must not show
 * printers that do not exist.
 */
export const loadPrintApi: () => Promise<PrintApi | null> = once(async () => {
  const base = address(import.meta.env.VITE_PRINT_API);
  if (base) return httpPrintApi(base);
  if (staffApiBase()) return null;
  const { createMockPrintApi } = await import("./mock/print-mock.ts");
  return createMockPrintApi();
});

export type { StaffApi, StreamHandlers } from "./types.ts";
export { ApiError } from "./errors.ts";
