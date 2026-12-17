import { describe, expect, it } from "vitest";
import http from "node:http";
import { httpStaffApi } from "../../src/api/client.ts";
import { ApiError } from "../../src/api/errors.ts";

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

describe("httpStaffApi", () => {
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
        res.end();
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
    await new Promise((r) => setTimeout(r, 1200));
    expect(saw).toBe(true);
    expect(hits).toBeGreaterThanOrEqual(1);
    stop();
    await close();
  });

  it("maps 401", async () => {
    const { url, close } = await startServer((_req, res) => {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { code: "unauthorized_device", message: "n" } }));
    });
    const api = httpStaffApi(url);
    await expect(api.getStatus()).rejects.toBeInstanceOf(ApiError);
    await close();
  });
});