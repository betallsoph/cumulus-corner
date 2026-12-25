import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrintApi, PrinterStatus, PrintHandlers, PrintJob } from "../../src/api/print.ts";
import { ApiError } from "../../src/api/errors.ts";
import { pollWhileDisconnectedSec } from "../../src/config.ts";
import { createPrintBoard } from "../../src/state/print.svelte.ts";

let api: PrintApi | null;
let stream: PrintHandlers | undefined;

vi.mock("../../src/api/index.ts", async () => ({
  ...(await vi.importActual<object>("../../src/api/errors.ts")),
  loadPrintApi: async () => api,
}));

const job = (id: string, state: PrintJob["state"]) => ({ id, state }) as PrintJob;
const paper = (sheetsLeft: number) => ({ id: "printer-1", sheetsLeft }) as PrinterStatus;

function service(part: Partial<PrintApi> = {}): PrintApi {
  const unused = async () => {
    throw new Error("unused");
  };
  return {
    listJobs: vi.fn(async () => [job("a", "stuck")]),
    listPrinters: vi.fn(async () => [paper(14)]),
    retry: unused,
    reprint: unused,
    cancel: unused,
    paperLoaded: unused,
    subscribe: (handlers) => {
      stream = handlers;
      return () => {
        stream = undefined;
      };
    },
    ...part,
  };
}

describe("print state", () => {
  let stop: (() => void) | undefined;
  const open = async (service: PrintApi | null) => {
    api = service;
    const print = createPrintBoard();
    stop = print.start();
    await vi.advanceTimersByTimeAsync(0);
    return print;
  };
  const poll = () => vi.advanceTimersByTimeAsync(pollWhileDisconnectedSec * 1000);

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    stop?.();
    stop = undefined;
    vi.useRealTimers();
  });

  it("a board without a print service shows no printing", async () => {
    const print = await open(null);
    await poll();
    expect([print.available, print.reachable]).toEqual([false, true]);
    await expect(print.retry("a")).rejects.toBeInstanceOf(ApiError);
  });

  it("keeps the last printers when the service goes down, and comes back by itself", async () => {
    const it = service();
    const print = await open(it);
    stream!.onConnect!();
    await vi.advanceTimersByTimeAsync(0);
    expect(print.jobs).toHaveLength(1);

    const down = new ApiError("network");
    vi.mocked(it.listJobs).mockRejectedValueOnce(down).mockRejectedValueOnce(down);
    stream!.onDisconnect!();
    await vi.advanceTimersByTimeAsync(0);
    expect([print.reachable, print.printers.length]).toEqual([false, 1]);
    await poll();
    expect(print.reachable).toBe(false);
    await poll();
    expect(print.reachable).toBe(true);
  });

  it("does not pile up questions while the service hangs", async () => {
    const it = service({ listJobs: vi.fn(() => new Promise<PrintJob[]>(() => {})) });
    await open(it);
    await poll();
    await poll();
    await poll();
    expect(it.listJobs).toHaveBeenCalledTimes(1);
  });

  it("takes live events, and does not lose one that comes during a reload", async () => {
    let answer: (jobs: PrintJob[]) => void = () => {};
    const it = service();
    const print = await open(it);
    vi.mocked(it.listJobs).mockImplementationOnce(() => new Promise((r) => (answer = r)));
    stream!.onConnect!();
    stream!.onJob!(job("b", "stuck"));
    stream!.onPrinter!(paper(3));
    answer([job("a", "stuck")]);
    await vi.advanceTimersByTimeAsync(0);
    expect(print.jobs.map((j) => j.id)).toEqual(["b", "a"]);
    expect(print.printers).toEqual([paper(3)]);
  });

  it("reads the lists again after an action, also after a refused one", async () => {
    const it = service({
      // This answer is late: the lists already say that the job went on.
      retry: async () => job("a", "stuck"),
      cancel: async () => {
        throw new ApiError("conflict", undefined, "invalid_state");
      },
    });
    const print = await open(it);
    vi.mocked(it.listJobs).mockResolvedValue([job("a", "printing")]);
    await print.retry("a");
    await vi.advanceTimersByTimeAsync(0);
    expect(print.jobs).toEqual([job("a", "printing")]);

    vi.mocked(it.listJobs).mockResolvedValue([job("a", "done")]);
    await expect(print.cancel("a", "x")).rejects.toMatchObject({ kind: "conflict" });
    await vi.advanceTimersByTimeAsync(0);
    expect(print.jobs).toEqual([job("a", "done")]);
  });
});
