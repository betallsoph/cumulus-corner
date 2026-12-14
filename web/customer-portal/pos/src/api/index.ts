import type { PosApi } from "./types.ts";
import { httpPosApi } from "./client.ts";

/** Thay bằng literal lúc dựng — nhánh mock bị cắt khỏi bản có VITE_POS_API. */
const hasProdApi = Boolean(
  import.meta.env.VITE_POS_API &&
    String(import.meta.env.VITE_POS_API).trim() !== "",
);

let cached: PosApi | null = null;
let inflight: Promise<PosApi> | null = null;

async function doLoadPosApi(): Promise<PosApi> {
  if (hasProdApi) {
    cached = httpPosApi(String(import.meta.env.VITE_POS_API).trim());
    return cached;
  }
  const { createMockPosApi } = await import("./mock/server.ts");
  if (!cached) {
    cached = createMockPosApi();
  }
  return cached;
}

/** Lấy API thật hoặc giả; máy chủ giả chỉ nạp khi không có VITE_POS_API */
export function loadPosApi(): Promise<PosApi> {
  if (cached) return Promise.resolve(cached);
  inflight ??= doLoadPosApi().finally(() => {
    inflight = null;
  });
  return inflight;
}

export function posApiBase(): string | undefined {
  const base = import.meta.env.VITE_POS_API as string | undefined;
  return base && String(base).trim() !== "" ? String(base).trim() : undefined;
}

export type { PosApi, StreamHandlers } from "./types.ts";
export { ApiError } from "./errors.ts";