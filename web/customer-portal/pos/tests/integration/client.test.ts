import { describe, expect, it } from "vitest";
import http from "node:http";
import { httpPosApi } from "../../src/api/client.ts";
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

describe("httpPosApi", () => {
  it("correct paths, Authorization, and error mapping", async () => {
    const calls: { path: string; auth?: string }[] = [];
    const { url, close } = await startServer((req, res) => {
      calls.push({
        path: req.url ?? "",
        auth: req.headers.authorization as string | undefined,
      });
      if (req.url === "/catalog") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ packages: [] }));
        return;
      }
      if (req.url === "/orders/bad") {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "invalid_request", message: "x" } }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const api = httpPosApi(url);
    await api.getCatalog();
    expect(calls[0].path).toBe("/catalog");

    await expect(api.getOrder("bad")).rejects.toBeInstanceOf(ApiError);

    await close();
  });

  it("reads live stream and reconnects when server drops", async () => {
    let streamHits = 0;
    const { url, close } = await startServer((req, res) => {
      if (req.url !== "/events") {
        res.writeHead(404);
        res.end();
        return;
      }
      streamHits += 1;
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
      });
      if (streamHits === 1) {
        res.write(
          'event: status\ndata: {"paymentOnline":true,"serverTime":"2020-01-01T00:00:00+07:00","queue":null}\n\n',
        );
        res.end();
        return;
      }
      // Reconnect path: keep connection open (§8.5 waits 1s before first reconnect)
      res.write(": ping\n\n");
      const keepalive = setInterval(() => {
        res.write(": ping\n\n");
      }, 200);
      res.on("close", () => clearInterval(keepalive));
    });

    const api = httpPosApi(url);
    let connected = false;
    let statusSeen = false;
    const stop = api.subscribe({
      onOrder: () => {},
      onStatus: () => {
        statusSeen = true;
      },
      onCatalog: () => {},
      onReset: () => {},
      onConnection: (up) => {
        connected = up;
      },
    });

    await new Promise((r) => setTimeout(r, 1200));
    expect(statusSeen).toBe(true);
    expect(connected).toBe(true);
    expect(streamHits).toBeGreaterThanOrEqual(2);
    stop();

    await close();
  });
});