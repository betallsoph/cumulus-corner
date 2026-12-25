import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMockPrintApi,
  mockPrintSheetMs,
  mockPrintStartMs,
  PRINT_SCENARIOS,
  type PrintMockPanel,
} from "../../src/api/mock/print-mock.ts";
import type { PrinterStatus, PrintJob, PrintReason } from "../../src/api/print.ts";
import { copy } from "../../src/copy.ts";
import {
  canReprint,
  inkText,
  newestFirst,
  paperText,
  printerName,
  problemText,
  shownReasons,
  stuckJobs,
} from "../../src/print.ts";

const job = (part: Partial<PrintJob>): PrintJob => ({
  id: "j",
  boothNumber: 1,
  sessionId: null,
  kind: "package",
  copies: 1,
  state: "waiting",
  reason: null,
  printerId: null,
  createdAt: "2026-12-25T10:00:00+07:00",
  startedAt: null,
  finishedAt: null,
  reprintOf: null,
  note: null,
  ...part,
});
const printer = (part: Partial<PrinterStatus>): PrinterStatus => ({
  id: "p",
  name: "Máy in 1",
  state: "idle",
  reasons: [],
  sheetsLeft: 14,
  trayCapacity: 20,
  paperLow: false,
  inks: [],
  waitingJobs: 0,
  ...part,
});

describe("print texts and lists", () => {
  it("stuck jobs come oldest first, the day's list newest first", () => {
    const jobs = [
      job({ id: "new", state: "stuck", createdAt: "2026-12-25T10:05:00+07:00" }),
      job({ id: "done", state: "done", createdAt: "2026-12-25T10:03:00+07:00" }),
      // The same moment written in another time zone must still sort by time.
      job({ id: "old", state: "stuck", createdAt: "2026-12-25T03:01:00Z" }),
    ];
    expect(stuckJobs(jobs).map((j) => j.id)).toEqual(["old", "new"]);
    expect(newestFirst(jobs).map((j) => j.id)).toEqual(["new", "done", "old"]);
    expect(jobs[0]!.id).toBe("new");
  });

  it("only a finished or stuck job can be printed again", () => {
    const states = ["waiting", "printing", "done", "stuck", "cancelled"] as const;
    expect(states.filter((state) => canReprint(job({ state })))).toEqual(["done", "stuck"]);
  });

  it("warns about paper before it runs out", () => {
    expect(paperText(printer({}))).toBe("Còn 14/20 tờ giấy");
    expect(paperText(printer({ sheetsLeft: 2, paperLow: true }))).toBe(
      "Còn 2/20 tờ giấy, sắp hết giấy",
    );
    expect(paperText(printer({ sheetsLeft: 0, paperLow: true }))).toBe("Còn 0/20 tờ giấy");
  });

  it("shows only inks whose level the printer tells", () => {
    const inks = [
      { name: "BK", percent: 80 },
      { name: "C", percent: null },
      { name: "M", percent: 0 },
    ];
    expect(inkText(printer({ inks }))).toBe("BK 80%, M 0%");
    expect(inkText(printer({ inks: [{ name: "BK", percent: null }] }))).toBe("");
  });

  it("names the printer only when one holds the job", () => {
    expect(printerName([printer({})], "p")).toBe("Máy in 1");
    expect(printerName([printer({})], null)).toBeNull();
    expect(printerName([], "p")).toBeNull();
  });

  it("does not say twice that a printer is not connected, and survives a reason it does not know", () => {
    expect(
      shownReasons(printer({ state: "offline", reasons: ["printer_offline", "paper_empty"] })),
    ).toEqual(["Hết giấy"]);
    const strange = "fuser_hot" as PrintReason;
    expect(shownReasons(printer({ state: "stopped", reasons: [strange, "unknown"] }))).toEqual([
      copy.printProblem.unknown.title,
    ]);
    expect(problemText(strange)).toBe(copy.printProblem.unknown);
    expect(problemText(null)).toBe(copy.printProblem.unknown);
  });
});

function mock(scenario?: string) {
  const win: { __printMock?: PrintMockPanel } = {};
  vi.stubGlobal("window", win);
  const api = createMockPrintApi({ scenario });
  vi.unstubAllGlobals();
  const stuck = async () => stuckJobs(await api.listJobs());
  const only = async () => (await api.listPrinters())[0]!;
  return { api, panel: win.__printMock!, stuck, only };
}
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("mock print service", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts in every scenario, and by default asks nothing of staff", async () => {
    for (const name of PRINT_SCENARIOS.filter((s) => s !== "down")) {
      await expect(createMockPrintApi({ scenario: name }).listJobs()).resolves.toBeInstanceOf(Array);
    }
    const { stuck, only } = mock();
    await run(60_000);
    expect(await stuck()).toEqual([]);
    expect(await only()).toMatchObject({ state: "idle", reasons: [], sheetsLeft: 14 });
    expect(await mock("none").api.listPrinters()).toEqual([]);
  });

  it.each([
    ["paper-jam", "paper_jam", "stopped"],
    ["cover-open", "cover_open", "stopped"],
    ["ink-empty", "ink_empty", "stopped"],
    ["printer-offline", "printer_offline", "offline"],
    ["too-slow", "too_slow", "printing"],
    ["unknown", "unknown", "stopped"],
  ])("%s: the job is stuck, retry goes on, and nothing is printed twice", async (name, reason, state) => {
    const { api, stuck, only } = mock(name);
    const [held] = await stuck();
    expect(held).toMatchObject({ state: "stuck", reason, copies: 2 });
    expect(await only()).toMatchObject({ state, reasons: [reason], waitingJobs: 1 });
    // Only an unknown error comes with a note that tells staff what to check.
    expect(held!.note === null).toBe(reason !== "unknown");

    expect(await api.retry(held!.id)).toMatchObject({ state: "printing", reason: null, note: null });
    await expect(api.retry(held!.id)).rejects.toMatchObject({ code: "invalid_state" });
    await run(3 * mockPrintSheetMs + mockPrintStartMs);
    expect(await stuck()).toEqual([]);
    // Two sheets of this job and one of the job behind it.
    expect(await only()).toMatchObject({ state: "idle", sheetsLeft: 11, waitingJobs: 0 });
  });

  it("paper: retry alone does not help, loading paper lets the job go on by itself", async () => {
    const { api, stuck, only } = mock("paper-empty");
    const [held] = await stuck();
    expect(await api.retry(held!.id)).toMatchObject({ state: "stuck", reason: "paper_empty" });
    await api.paperLoaded("printer-1", 20);
    expect(await stuck()).toEqual([]);
    await run(3 * mockPrintSheetMs + mockPrintStartMs);
    expect(await only()).toMatchObject({ sheetsLeft: 17, state: "idle" });
  });

  it("runs out of paper in the middle of a job and later prints only what is missing", async () => {
    const { api, panel, stuck, only } = mock("low");
    panel.addJob();
    panel.addJob();
    await run(2 * mockPrintSheetMs + mockPrintStartMs);
    expect(await only()).toMatchObject({ sheetsLeft: 0, paperLow: true, reasons: ["paper_empty"] });
    await run(mockPrintStartMs);
    expect(await stuck()).toHaveLength(1);
    await api.paperLoaded("printer-1", 1);
    await run(mockPrintSheetMs);
    expect(await stuck()).toHaveLength(1);
    await api.paperLoaded("printer-1", 20);
    await run(mockPrintSheetMs);
    expect(await only()).toMatchObject({ sheetsLeft: 19, state: "idle" });
  });

  it("reprints with a reason, but not a picture that was deleted or a job still under way", async () => {
    const { api } = mock("busy");
    const jobs = await api.listJobs();
    const done = jobs.filter((j) => j.state === "done");
    const again = await api.reprint(done[0]!.id, { copies: 3, note: "Ảnh nhòe" });
    expect(again).toMatchObject({
      kind: "reprint",
      copies: 3,
      note: "Ảnh nhòe",
      reprintOf: done[0]!.id,
      state: "waiting",
    });
    await expect(api.reprint(done.at(-1)!.id, { copies: 1, note: "x" })).rejects.toMatchObject({
      code: "picture_deleted",
    });
    const busy = jobs.find((j) => j.state === "printing")!;
    await expect(api.reprint(busy.id, { copies: 1, note: "x" })).rejects.toMatchObject({
      kind: "conflict",
    });
  });

  it("cancels a stuck job with a reason, and the next job meets the same problem", async () => {
    const { api, stuck } = mock("paper-jam");
    const [held] = await stuck();
    expect(await api.cancel(held!.id, { note: "Khách về rồi" })).toMatchObject({
      state: "cancelled",
      reason: null,
      note: "Khách về rồi",
    });
    await expect(api.cancel(held!.id, { note: "x" })).rejects.toMatchObject({ kind: "conflict" });
    await run(mockPrintStartMs);
    const [next] = await stuck();
    expect(next).toMatchObject({ reason: "paper_jam" });
    expect(next!.id).not.toBe(held!.id);
  });
});
