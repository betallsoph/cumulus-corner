import { ApiError } from "../errors.ts";
import type {
  PrintApi,
  PrinterStatus,
  PrintHandlers,
  PrintJob,
  PrintKind,
  PrintReason,
} from "../print.ts";

/** How long the mock printer takes to accept a job and to print one sheet. */
export const mockPrintStartMs = 2_000;
export const mockPrintSheetMs = 8_000;

const TRAY = 20;
const LOW_AT = 2;

const REASONS: PrintReason[] = [
  "paper_empty",
  "paper_jam",
  "cover_open",
  "ink_empty",
  "printer_offline",
  "too_slow",
  "unknown",
];

/** The kind of note the real service writes when the power went while a sheet was printing. */
export const MOCK_UNSURE_NOTE =
  "Không chắc tờ 1 trong 2 tờ đã in ra chưa. Coi khay giấy ra: chưa có thì bấm thử lại, có rồi thì in lại số tờ còn thiếu rồi hủy lệnh này.";

/** Opened with `?print=<name>`. Every reason is a scenario too, for example `?print=paper-jam`. */
export const PRINT_SCENARIOS = [
  "ok",
  "low",
  "busy",
  ...REASONS.map((r) => r.replace("_", "-")),
  "all-stuck",
  "down",
  "none",
];

export interface PrintMockPanel {
  addJob(): void;
  /** An empty reason means the printer is fine again. */
  setProblem(reason: string): void;
  /** Turns the print service off or on. */
  toggleService(): void;
}

function scenarioFromLocation(): string {
  if (typeof location === "undefined") return "ok";
  return new URLSearchParams(location.search).get("print") ?? "ok";
}

export function createMockPrintApi(options: { scenario?: string } = {}): PrintApi {
  const scenario = options.scenario ?? scenarioFromLocation();
  const agoIso = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

  let jobs: PrintJob[] = [];
  let up = scenario !== "down";
  let sheetsLeft = scenario === "low" ? LOW_AT : 14;
  let problem: PrintReason | null = null;
  /** The job the printer holds, printing or stuck, and how many of its sheets are not out yet. */
  let held: string | null = null;
  let sheetsToGo = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<PrintHandlers>();
  /** Too old to print again. */
  const withoutPicture = new Set<string>();

  const add = (kind: PrintKind, boothNumber: number, copies: number, more: Partial<PrintJob> = {}) => {
    const job: PrintJob = {
      id: crypto.randomUUID(),
      boothNumber,
      sessionId: crypto.randomUUID(),
      kind,
      copies,
      state: "waiting",
      reason: null,
      printerId: null,
      createdAt: agoIso(0),
      startedAt: null,
      finishedAt: null,
      reprintOf: null,
      note: null,
      ...more,
    };
    jobs = [job, ...jobs];
    return job;
  };

  const printer = (): PrinterStatus => {
    const trouble = problem ?? (sheetsLeft === 0 ? "paper_empty" : null);
    let state: PrinterStatus["state"] = held ? "printing" : "idle";
    if (trouble === "printer_offline") state = "offline";
    else if (trouble && trouble !== "too_slow") state = "stopped";
    return {
      id: "printer-1",
      name: "Máy in 1",
      state,
      reasons: trouble ? [trouble] : [],
      sheetsLeft,
      trayCapacity: TRAY,
      paperLow: sheetsLeft <= LOW_AT,
      inks: ["BK", "C", "M", "Y", "LC", "LM"].map((name, i) => ({
        name,
        percent: trouble === "ink_empty" && name === "M" ? 0 : 82 - i * 9,
      })),
      waitingJobs: jobs.filter((j) => j.state === "waiting").length,
    };
  };

  const tell = (send: (h: PrintHandlers) => void) => {
    if (up) for (const h of listeners) send(h);
  };
  const tellPrinter = () => tell((h) => h.onPrinter?.(printer()));

  const change = (id: string, part: Partial<PrintJob>): PrintJob => {
    jobs = jobs.map((j) => (j.id === id ? { ...j, ...part } : j));
    const job = jobs.find((j) => j.id === id)!;
    tell((h) => h.onJob?.({ ...job }));
    return job;
  };

  const printSheet = () => {
    if (!held) return;
    const trouble = problem ?? (sheetsLeft === 0 ? "paper_empty" : null);
    if (trouble) {
      const note = trouble === "unknown" ? MOCK_UNSURE_NOTE : null;
      change(held, { state: "stuck", reason: trouble, ...(note ? { note } : {}) });
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      sheetsLeft -= 1;
      sheetsToGo -= 1;
      if (sheetsToGo > 0) printSheet();
      else {
        change(held!, { state: "done", finishedAt: agoIso(0) });
        held = null;
        takeNext();
      }
      tellPrinter();
    }, mockPrintSheetMs);
  };

  const printHeld = () => {
    if (!held) return;
    const job = jobs.find((j) => j.id === held)!;
    change(job.id, {
      state: "printing",
      reason: null,
      note: job.note === MOCK_UNSURE_NOTE ? null : job.note,
      printerId: "printer-1",
      startedAt: job.startedAt ?? agoIso(0),
    });
    printSheet();
    tellPrinter();
  };

  function takeNext() {
    if (held || timer) return;
    if (!jobs.some((j) => j.state === "waiting")) return;
    timer = setTimeout(() => {
      timer = undefined;
      const job = jobs.findLast((j) => j.state === "waiting");
      if (!job) return;
      held = job.id;
      sheetsToGo = job.copies;
      printHeld();
    }, mockPrintStartMs);
  }

  const setProblem = (reason: PrintReason | null) => {
    problem = reason;
    if (reason === "paper_empty") {
      problem = null;
      sheetsLeft = 0;
    }
    if (held) {
      clearTimeout(timer);
      timer = undefined;
      printHeld();
    }
    tellPrinter();
  };

  const letGo = (id: string) => {
    if (held !== id) return;
    clearTimeout(timer);
    timer = undefined;
    held = null;
    takeNext();
  };

  const seed = () => {
    if (scenario === "none") return;
    const done = (minutes: number) => ({
      state: "done" as const,
      printerId: "printer-1",
      createdAt: agoIso(minutes),
      startedAt: agoIso(minutes),
      finishedAt: agoIso(minutes - 1),
    });
    withoutPicture.add(add("package", 1, 2, done(110)).id);
    const first = add("package", 2, 2, done(52));
    add("reprint", 2, 1, { ...done(47), reprintOf: first.id, note: "Ảnh bị lem mực" });
    add("extra", 1, 3, {
      ...done(31),
      state: "cancelled",
      finishedAt: agoIso(30),
      note: "Khách không lấy nữa",
    });
    add("package", 1, 2, done(12));

    if (scenario === "all-stuck") {
      REASONS.forEach((reason, i) => {
        add(i % 3 === 1 ? "extra" : "package", (i % 2) + 1, reason === "unknown" ? 2 : (i % 3) + 1, {
          state: "stuck",
          reason,
          note: reason === "unknown" ? MOCK_UNSURE_NOTE : null,
          // No printer has taken this one, as when all of them were off for too long.
          printerId: reason === "printer_offline" ? null : "printer-1",
          createdAt: agoIso(REASONS.length - i),
          startedAt: reason === "printer_offline" ? null : agoIso(REASONS.length - i),
        });
      });
      return;
    }
    const reason = REASONS.find((r) => r.replace("_", "-") === scenario);
    if (reason || scenario === "busy") {
      const job = add("package", 2, 2, { createdAt: agoIso(2), startedAt: agoIso(1) });
      add("extra", 1, 1, { createdAt: agoIso(1) });
      held = job.id;
      sheetsToGo = job.copies;
      if (reason) setProblem(reason);
      else printHeld();
    }
  };
  seed();

  const find = (id: string): PrintJob => {
    if (!up) throw new ApiError("network");
    const job = jobs.find((j) => j.id === id);
    if (!job) throw new ApiError("notFound", undefined, "job_not_found");
    return job;
  };
  const refuse = () => new ApiError("conflict", undefined, "invalid_state");

  const api: PrintApi = {
    async listJobs() {
      if (!up) throw new ApiError("network");
      return jobs.map((j) => ({ ...j }));
    },
    async listPrinters() {
      if (!up) throw new ApiError("network");
      return scenario === "none" ? [] : [printer()];
    },
    /** Staff are taken at their word that the printer is fixed, except for paper, which is counted. */
    async retry(id) {
      const job = find(id);
      if (job.state !== "stuck") throw refuse();
      if (sheetsLeft === 0) return { ...job };
      problem = null;
      if (held === id) printHeld();
      else {
        change(id, { state: "waiting", reason: null, note: null });
        takeNext();
        tellPrinter();
      }
      return { ...find(id) };
    },
    async reprint(id, { copies, note }) {
      const old = find(id);
      if (old.state !== "done" && old.state !== "stuck") throw refuse();
      if (withoutPicture.has(id)) throw new ApiError("network", undefined, "picture_deleted");
      const job = add("reprint", old.boothNumber, copies, {
        sessionId: old.sessionId,
        reprintOf: old.reprintOf ?? old.id,
        note,
      });
      tell((h) => h.onJob?.({ ...job }));
      tellPrinter();
      takeNext();
      return { ...job };
    },
    async cancel(id, { note }) {
      const job = find(id);
      if (job.state === "done" || job.state === "cancelled") throw refuse();
      change(id, { state: "cancelled", reason: null, note, finishedAt: agoIso(0) });
      letGo(id);
      tellPrinter();
      return { ...find(id) };
    },
    async paperLoaded(id, sheets) {
      if (!up) throw new ApiError("network");
      if (id !== "printer-1") throw new ApiError("notFound", undefined, "printer_not_found");
      const wasEmpty = sheetsLeft === 0;
      sheetsLeft = sheets;
      if (wasEmpty && held) printHeld();
      tellPrinter();
      return printer();
    },
    subscribe(handlers) {
      listeners.add(handlers);
      if (up) queueMicrotask(() => handlers.onConnect?.());
      return () => {
        listeners.delete(handlers);
      };
    },
  };

  if (typeof window !== "undefined") {
    const panel: PrintMockPanel = {
      addJob() {
        const job = add("package", 1, 2);
        tell((h) => h.onJob?.({ ...job }));
        tellPrinter();
        takeNext();
      },
      setProblem: (reason) => setProblem(REASONS.find((r) => r === reason) ?? null),
      toggleService() {
        up = !up;
        for (const h of listeners) (up ? h.onConnect : h.onDisconnect)?.();
      },
    };
    (window as unknown as { __printMock?: PrintMockPanel }).__printMock = panel;
  }

  return api;
}
