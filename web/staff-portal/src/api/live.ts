import { reconnectBackoffSec, streamSilenceSec } from "../config.ts";
import { authHeaders } from "./http.ts";
import { createSseParser } from "./sse.ts";

export interface LiveHandlers {
  onEvent: (event: string, data: unknown) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

/** Reads a live channel with `fetch`, so the device key can be sent, and opens it again when it drops. */
export function openLiveChannel(url: string, handlers: LiveHandlers): () => void {
  let stopped = false;
  let attempt = 0;
  let connecting = false;
  let silenceReconnect = false;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let streamAbort: AbortController | undefined;

  const resetSilence = () => {
    if (silenceTimer) clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      silenceReconnect = true;
      handlers.onDisconnect?.();
      connecting = false;
      void streamAbort?.abort();
      if (stopped) return;
      const delay = reconnectBackoffSec[0] * 1000;
      attempt = 1;
      setTimeout(() => {
        void connect();
      }, delay);
    }, streamSilenceSec * 1000);
  };

  const parser = createSseParser((ev) => {
    resetSilence();
    try {
      handlers.onEvent(ev.event, JSON.parse(ev.data));
    } catch {
      /* one bad event must not close the channel */
    }
  });

  const connect = async () => {
    if (stopped || connecting) return;
    connecting = true;
    silenceReconnect = false;
    try {
      if (reader) {
        try {
          await reader.cancel();
        } catch {
          /* ignore */
        }
      }
      streamAbort = new AbortController();
      const res = await fetch(url, {
        headers: { ...authHeaders(), accept: "text/event-stream" },
        signal: streamAbort.signal,
      });
      if (!res.ok || !res.body) throw new Error("sse failed");
      handlers.onConnect?.();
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
      if (silenceReconnect) return;
      handlers.onDisconnect?.();
      if (stopped) return;
      const idx = Math.min(attempt, reconnectBackoffSec.length - 1);
      const delay = reconnectBackoffSec[idx] * 1000;
      attempt += 1;
      setTimeout(() => void connect(), delay);
    } finally {
      connecting = false;
    }
  };

  void connect();
  return () => {
    stopped = true;
    if (silenceTimer) clearTimeout(silenceTimer);
    streamAbort?.abort();
    void reader?.cancel().catch(() => {});
    handlers.onDisconnect?.();
  };
}
