import type { StaffApi } from "./types.ts";
import { httpStaffApi } from "./client.ts";

const hasProdApi = Boolean(
  import.meta.env.VITE_STAFF_API &&
    String(import.meta.env.VITE_STAFF_API).trim() !== "",
);

let cached: StaffApi | null = null;
let inflight: Promise<StaffApi> | null = null;

async function doLoadStaffApi(): Promise<StaffApi> {
  if (hasProdApi) {
    cached = httpStaffApi(String(import.meta.env.VITE_STAFF_API).trim());
    return cached;
  }
  const { createMockStaffApi } = await import("./mock/staff-mock.ts");
  if (!cached) {
    cached = createMockStaffApi();
  }
  return cached;
}

export function loadStaffApi(): Promise<StaffApi> {
  if (cached) return Promise.resolve(cached);
  inflight ??= doLoadStaffApi().finally(() => {
    inflight = null;
  });
  return inflight;
}

export function staffApiBase(): string | undefined {
  const base = import.meta.env.VITE_STAFF_API as string | undefined;
  return base && String(base).trim() !== "" ? String(base).trim() : undefined;
}

export type { StaffApi, StreamHandlers } from "./types.ts";
export { ApiError } from "./errors.ts";