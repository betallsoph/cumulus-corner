// Ticket page API contract — see shared-contracts/api/pos.md
//
//   GET  {API}/catalog              -> Catalog
//   GET  {API}/status               -> PosStatus
//   POST {API}/repeat-offers        -> RepeatOffer (404 repeat_code_not_usable, 429 too_many_attempts)
//   POST {API}/orders               -> Order (503 payment_offline if method=bank while bank offline)
//   GET  {API}/orders/{id}          -> Order
//   POST {API}/orders/{id}/cash     -> Order
//   POST {API}/orders/{id}/renew    -> Order
//   POST {API}/orders/{id}/leave    -> 204
//   POST {API}/device/heartbeat     -> 204
//   GET  {API}/events               -> SSE (order, status, catalog, reset, ping)
//
// When VITE_POS_API is empty, page uses mock server (dynamic import, omitted from production build).

import type { Catalog, Order, PosApi, PosStatus, RepeatOffer } from "./types.ts";
import { ApiError, apiErrorFromResponse } from "./errors.ts";
import { createSseParser, SSE_RECONNECT_DELAYS_MS } from "./sse.ts";
import { readDeviceKey } from "../storage.ts";
import { streamSilenceSec } from "../config.ts";

const REQUEST_TIMEOUT_MS = 8000;

/** Typical JSON call — 8s timeout (phase 4). SSE does not use this. */
async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    throw new ApiError("network");
  } finally {
    clearTimeout(timer);
  }
}

async function openEventStream(
  url: string,
  signal: AbortSignal,
): Promise<Response> {
  try {
    const res = await fetch(url, {
      headers: { ...authHeaders(), accept: "text/event-stream" },
      signal,
    });
    return res;
  } catch {
    throw new ApiError("network");
  }
}

function authHeaders(): Record<string, string> {
  const key = readDeviceKey();
  const h: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (key) h.authorization = `Device ${key}`;
  return h;
}

async function jsonRequest<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetchWithTimeout(url, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers as Record<string, string>) },
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function httpPosApi(base: string): PosApi {
  const root = base.replace(/\/+$/, "");

  return {
    mock: false,
    getCatalog: () => jsonRequest<Catalog>(`${root}/catalog`),
    getStatus: () => jsonRequest<PosStatus>(`${root}/status`),
    repeatOffer: (code) =>
      jsonRequest<RepeatOffer>(`${root}/repeat-offers`, {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    createOrder: (req) =>
      jsonRequest<Order>(`${root}/orders`, {
        method: "POST",
        body: JSON.stringify(req),
      }),
    getOrder: (id) => jsonRequest<Order>(`${root}/orders/${encodeURIComponent(id)}`),
    payCash: (id) =>
      jsonRequest<Order>(`${root}/orders/${encodeURIComponent(id)}/cash`, {
        method: "POST",
        body: "{}",
      }),
    renew: (id) =>
      jsonRequest<Order>(`${root}/orders/${encodeURIComponent(id)}/renew`, {
        method: "POST",
        body: "{}",
      }),
    leave: (id) =>
      jsonRequest<void>(`${root}/orders/${encodeURIComponent(id)}/leave`, {
        method: "POST",
        body: "{}",
      }),
    heartbeat: (hb) =>
      jsonRequest<void>(`${root}/device/heartbeat`, {
        method: "POST",
        body: JSON.stringify(hb),
      }),
    subscribe(handlers) {
      let stopped = false;
      let attempt = 0;
      let silenceTimer: ReturnType<typeof setTimeout> | undefined;
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      let streamAbort: AbortController | undefined;

      /** Silent longer than streamSilenceSec counts as disconnect — §8.5 */
      const resetSilence = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          void streamAbort?.abort();
          void connect();
        }, streamSilenceSec * 1000);
      };

      const parser = createSseParser((ev) => {
        resetSilence();
        if (ev.event === "order") {
          try {
            handlers.onOrder(JSON.parse(ev.data) as Order);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "status") {
          try {
            handlers.onStatus(JSON.parse(ev.data) as PosStatus);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "catalog") {
          handlers.onCatalog();
        } else if (ev.event === "reset") {
          handlers.onReset();
        }
      });

      const connect = async () => {
        if (stopped) return;
        try {
          if (reader) {
            try {
              await reader.cancel();
            } catch {
              /* ignore */
            }
          }
          streamAbort = new AbortController();
          const res = await openEventStream(
            `${root}/events`,
            streamAbort.signal,
          );
          if (!res.ok || !res.body) throw new Error("sse failed");
          handlers.onConnection(true);
          attempt = 0;
          reader = res.body.getReader();
          const decoder = new TextDecoder();
          resetSilence();
          while (!stopped) {
            const { done, value } = await reader.read();
            if (done) break;
            resetSilence();
            parser.feed(decoder.decode(value, { stream: true }));
          }
          throw new Error("stream ended");
        } catch {
          handlers.onConnection(false);
          if (stopped) return;
          const delay =
            SSE_RECONNECT_DELAYS_MS[
              Math.min(attempt, SSE_RECONNECT_DELAYS_MS.length - 1)
            ];
          attempt += 1;
          setTimeout(() => void connect(), delay);
        }
      };

      void connect();
      return () => {
        stopped = true;
        if (silenceTimer) clearTimeout(silenceTimer);
        streamAbort?.abort();
        void reader?.cancel().catch(() => {});
        handlers.onConnection(false);
      };
    },
  };
}