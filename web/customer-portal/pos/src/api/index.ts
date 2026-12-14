import type { PosApi } from "./types.ts";
import { httpPosApi } from "./client.ts";

let cached: PosApi | null = null;

/** Lấy API thật hoặc giả; máy chủ giả chỉ nạp khi không có VITE_POS_API */
export async function loadPosApi(): Promise<PosApi> {
  if (cached) return cached;
  const base = import.meta.env.VITE_POS_API as string | undefined;
  if (base && String(base).trim() !== "") {
    cached = httpPosApi(String(base).trim());
    return cached;
  }
  const { createMockPosApi } = await import("./mock/server.ts");
  cached = createMockPosApi();
  return cached;
}

export function posApiBase(): string | undefined {
  const base = import.meta.env.VITE_POS_API as string | undefined;
  return base && String(base).trim() !== "" ? String(base).trim() : undefined;
}

export type { PosApi, StreamHandlers } from "./types.ts";
export { ApiError } from "./errors.ts";