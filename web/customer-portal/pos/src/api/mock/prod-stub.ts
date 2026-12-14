import type { PosApi } from "../types.ts";

/** Thay server giả khi dựng với VITE_POS_API — không kèm mã QR thử. */
export function createMockPosApi(): PosApi {
  throw new Error("Máy chủ giả không có trong bản dựng production");
}