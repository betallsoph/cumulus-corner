import http from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpPrintApi } from "../../src/api/print.ts";

describe("httpPrintApi", () => {
  let server: http.Server | undefined;
  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
  });

  /** Answers like `print-worker` behind the gateway and writes down what was asked. */
  async function start(answers: Record<string, [status: number, body: unknown]>) {
    const asked: string[] = [];
    server = http.createServer((req, res) => {
      let sent = "";
      req.on("data", (part) => (sent += part));
      req.on("end", () => {
        const call = `${req.method} ${req.url}`;
        asked.push(sent ? `${call} ${sent}` : call);
        if (req.url === "/api/print/staff/events") {
          res.writeHead(200, { "content-type": "text/event-stream" });
          res.write(': ping\n\nevent: print_job\ndata: {"id":"a","state":"stuck"}\n\n');
          res.write('event: printer\ndata: {"id":"printer-1"}\n\n');
          return;
        }
        const [status, body] = answers[call] ?? [404, { error: { code: "job_not_found" } }];
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      });
    });
    await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
    const { port } = server.address() as { port: number };
    return { api: httpPrintApi(`http://127.0.0.1:${port}/api/print/staff/`), asked };
  }

  it("calls the routes of the contract", async () => {
    const at = "/api/print/staff";
    const { api, asked } = await start({
      [`GET ${at}/jobs`]: [200, { jobs: [{ id: "a" }] }],
      [`GET ${at}/printers`]: [200, { printers: [{ id: "printer-1" }] }],
      [`POST ${at}/jobs/a/retry`]: [200, { id: "a" }],
      [`POST ${at}/jobs/a/reprint`]: [201, { id: "b" }],
      [`POST ${at}/jobs/a/cancel`]: [200, { id: "a" }],
      [`POST ${at}/printers/printer-1/paper-loaded`]: [200, { id: "printer-1" }],
    });
    expect(await api.listJobs()).toEqual([{ id: "a" }]);
    expect(await api.listPrinters()).toEqual([{ id: "printer-1" }]);
    await api.retry("a");
    expect(await api.reprint("a", { copies: 2, note: "nhòe" })).toEqual({ id: "b" });
    await api.cancel("a", { note: "thôi" });
    await api.paperLoaded("printer-1", 20);
    expect(asked.slice(2)).toEqual([
      `POST ${at}/jobs/a/retry {}`,
      `POST ${at}/jobs/a/reprint {"copies":2,"note":"nhòe"}`,
      `POST ${at}/jobs/a/cancel {"note":"thôi"}`,
      `POST ${at}/printers/printer-1/paper-loaded {"sheets":20}`,
    ]);
  });

  it("keeps the server's code, which tells a deleted picture from a broken line", async () => {
    const { api } = await start({
      "POST /api/print/staff/jobs/old/reprint": [410, { error: { code: "picture_deleted" } }],
      "POST /api/print/staff/jobs/a/retry": [409, { error: { code: "invalid_state" } }],
    });
    await expect(api.reprint("old", { copies: 1, note: "x" })).rejects.toMatchObject({
      code: "picture_deleted",
    });
    await expect(api.retry("a")).rejects.toMatchObject({ kind: "conflict" });
    await expect(api.retry("gone")).rejects.toMatchObject({ kind: "notFound" });
  });

  it("reads the live channel", async () => {
    const { api } = await start({});
    const onJob = vi.fn();
    const onPrinter = vi.fn();
    const stop = api.subscribe({ onJob, onPrinter });
    await vi.waitFor(() => expect(onPrinter).toHaveBeenCalledWith({ id: "printer-1" }));
    expect(onJob).toHaveBeenCalledWith({ id: "a", state: "stuck" });
    stop();
  });
});
