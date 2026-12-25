import { afterEach, describe, expect, it, vi } from "vitest";
import http from "node:http";
import { httpStaffApi } from "../../src/api/client.ts";
import { ApiError } from "../../src/api/errors.ts";
import { reconnectBackoffSec, streamSilenceSec } from "../../src/config.ts";
import { storageKeys } from "../../src/storage.ts";

function startServer(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") return reject(new Error("no addr"));
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((res, rej) => server.close((e) => (e ? rej(e) : res()))),
      });
    });
  });
}

function stubDeviceKey(value: string) {
  const bag = new Map<string, string>([[storageKeys.deviceKey, value]]);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => bag.get(k) ?? null,
    setItem: (k: string, v: string) => {
      bag.set(k, v);
    },
    removeItem: (k: string) => {
      bag.delete(k);
    },
    key: (i: number) => [...bag.keys()][i] ?? null,
    get length() {
      return bag.size;
    },
  });
}

describe("httpStaffApi", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("maps errors and opens SSE", async () => {
    let hits = 0;
    const { url, close } = await startServer((req, res) => {
      if (req.url === "/status") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            queue: null,
            paymentOnline: true,
            serverTime: "2025-01-01T00:00:00+07:00",
            shop: { code: "DL01", name: "Test" },
          }),
        );
        return;
      }
      if (req.url === "/orders/x") {
        res.writeHead(409, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "invalid_state", message: "x" } }));
        return;
      }
      if (req.url === "/events") {
        hits += 1;
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.write(
          'event: status\ndata: {"queue":null,"paymentOnline":true,"serverTime":"2025-01-01T00:00:00+07:00","shop":{"code":"DL01","name":"T"}}\n\n',
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const api = httpStaffApi(url);
    await api.getStatus();
    await expect(api.getOrder("x")).rejects.toMatchObject({ kind: "conflict" });

    let saw = false;
    const stop = api.subscribe({
      onStatus: () => {
        saw = true;
      },
    });
    await vi.waitFor(() => expect(saw).toBe(true));
    expect(hits).toBeGreaterThanOrEqual(1);
    stop();
    await close();
  });

  it("maps 401 and 400 message", async () => {
    const { url, close } = await startServer((req, res) => {
      if (req.url === "/status") {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "unauthorized_device", message: "n" } }));
        return;
      }
      if (req.url === "/orders/bad") {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "invalid_request", message: "note required" } }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    const api = httpStaffApi(url);
    await expect(api.getStatus()).rejects.toBeInstanceOf(ApiError);
    await expect(api.getOrder("bad")).rejects.toMatchObject({
      kind: "invalid",
      message: "note required",
    });
    await close();
  });

  it("reads and changes the checklists, and hears about them", async () => {
    const asked: string[] = [];
    const { url, close } = await startServer((req, res) => {
      let body = "";
      req.on("data", (part) => (body += part));
      req.on("end", () => {
        if (req.url === "/events") {
          res.writeHead(200, { "content-type": "text/event-stream" });
          res.write('event: checklists\ndata: {"day":"2026-12-25"}\n\n');
          return;
        }
        asked.push(`${req.method} ${req.url} ${body}`.trim());
        res.writeHead(200, { "content-type": "application/json" });
        res.end("{}");
      });
    });
    const api = httpStaffApi(url);
    await api.getChecklists();
    await api.getChecklist("closing");
    await api.tickChecklistItem("opening", { key: "test_shot:1", done: true });
    await api.skipChecklistItem("closing", { key: "photos_sent", staffName: "Lan", note: null });
    await api.finishChecklist("closing", "Lan");
    await api.restartChecklist("closing");
    expect(asked).toEqual([
      "GET /checklists",
      "GET /checklists/closing",
      'POST /checklists/opening/tick {"key":"test_shot:1","done":true}',
      'POST /checklists/closing/skip {"key":"photos_sent","staffName":"Lan","note":null}',
      'POST /checklists/closing/finish {"staffName":"Lan"}',
      "POST /checklists/closing/restart {}",
    ]);
    let day = "";
    const stop = api.subscribe({ onChecklists: (today) => (day = today.day) });
    await vi.waitFor(() => expect(day).toBe("2026-12-25"));
    stop();
    await close();
  });

  it("sends Device authorization header when a key is stored", async () => {
    stubDeviceKey("desk-unit-42");
    let auth = "";
    const { url, close } = await startServer((req, res) => {
      auth = req.headers.authorization ?? "";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ shop: { code: "DL01", name: "T" } }));
    });
    const api = httpStaffApi(url);
    await api.getStatus();
    expect(auth).toBe("Device desk-unit-42");
    await close();
  });

  it("maps 404 not found on missing order", async () => {
    const { url, close } = await startServer((req, res) => {
      if (req.url === "/orders/missing-id") {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "not_found", message: "gone" } }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    const api = httpStaffApi(url);
    await expect(api.getOrder("missing-id")).rejects.toMatchObject({ kind: "notFound" });
    await close();
  });

  it("maps transport failure to network", async () => {
    const { url, close } = await startServer((_req, res) => {
      res.socket?.destroy();
    });
    const api = httpStaffApi(url);
    await expect(api.getStatus()).rejects.toMatchObject({ kind: "network" });
    await close();
  });

  it("reconnects once with backoff after stream silence", async () => {
    let hits = 0;
    const { url, close } = await startServer((req, res) => {
      if (req.url !== "/events") {
        res.writeHead(404);
        res.end();
        return;
      }
      hits += 1;
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write('event: status\ndata: {"shop":{"code":"DL01","name":"T"}}\n\n');
    });
    vi.useFakeTimers();
    const api = httpStaffApi(url);
    let disconnected = false;
    const stop = api.subscribe({
      onDisconnect: () => {
        disconnected = true;
      },
    });
    await vi.waitFor(() => expect(hits).toBe(1));
    await vi.advanceTimersByTimeAsync(
      streamSilenceSec * 1000 + reconnectBackoffSec[0] * 1000 + 50,
    );
    expect(disconnected).toBe(true);
    await vi.waitFor(() => expect(hits).toBe(2));
    stop();
    await close();
  });
});