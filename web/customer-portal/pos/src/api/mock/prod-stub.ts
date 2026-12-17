import type { PosApi } from "../types.ts";

/** Replaces mock server when building with VITE_POS_API — no test QR. */
export function createMockPosApi(): PosApi {
  throw new Error("Mock server is not included in production builds");
}