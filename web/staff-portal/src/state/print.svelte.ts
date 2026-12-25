import { ApiError, loadPrintApi } from "../api/index.ts";
import type { PrintApi, PrinterStatus, PrintJob } from "../api/print.ts";
import { pollWhileDisconnectedSec } from "../config.ts";
import { trackReloads, upsert } from "./reloads.ts";

export interface PrintBoard {
  /** False when this board has no printing at all. */
  readonly available: boolean;
  /** The last question to the print service was answered. What is shown may be old when it was not. */
  readonly reachable: boolean;
  readonly jobs: PrintJob[];
  readonly printers: PrinterStatus[];
  refresh: () => Promise<void>;
  /** Answers with the job as it is now: it stays stuck while the printer is not fixed. */
  retry: (id: string) => Promise<PrintJob>;
  reprint: (id: string, copies: number, note: string) => Promise<PrintJob>;
  cancel: (id: string, note: string) => Promise<PrintJob>;
  paperLoaded: (printerId: string, sheets: number) => Promise<PrinterStatus>;
  start: () => () => void;
}

/** Printing has its own state: when its service is down, the rest of the board must not notice. */
export function createPrintBoard(): PrintBoard {
  let available = $state(false);
  let reachable = $state(true);
  let jobs = $state<PrintJob[]>([]);
  let printers = $state<PrinterStatus[]>([]);

  let api: PrintApi | null = null;
  let connected = false;
  let asking = 0;

  const { applyEvent, reload } = trackReloads();

  const putJob = (job: PrintJob) => applyEvent(() => (jobs = upsert(jobs, job)));
  const putPrinter = (printer: PrinterStatus) =>
    applyEvent(() => (printers = upsert(printers, printer, "end")));

  const refresh = async () => {
    const service = api;
    if (!service) return;
    asking += 1;
    try {
      await reload(
        () => Promise.all([service.listJobs(), service.listPrinters()]),
        ([allJobs, allPrinters]) => {
          jobs = allJobs;
          printers = allPrinters;
        },
      );
      reachable = true;
    } catch {
      reachable = false;
    } finally {
      asking -= 1;
    }
  };

  /**
   * The lists are read again after every action: a refusal often means that they are old, and an
   * answer may arrive after a newer event and show an older state.
   */
  const act = async <T>(work: (service: PrintApi) => Promise<T>, show: (answer: T) => void) => {
    try {
      if (!api) throw new ApiError("network");
      const answer = await work(api);
      show(answer);
      return answer;
    } finally {
      void refresh();
    }
  };

  return {
    get available() {
      return available;
    },
    get reachable() {
      return reachable;
    },
    get jobs() {
      return jobs;
    },
    get printers() {
      return printers;
    },
    refresh,
    retry: (id) => act((s) => s.retry(id), putJob),
    reprint: (id, copies, note) => act((s) => s.reprint(id, { copies, note }), putJob),
    cancel: (id, note) => act((s) => s.cancel(id, { note }), putJob),
    paperLoaded: (id, sheets) => act((s) => s.paperLoaded(id, sheets), putPrinter),
    start() {
      let stopped = false;
      let unsubscribe: (() => void) | undefined;

      void loadPrintApi().then((loaded) => {
        if (stopped || !loaded) return;
        api = loaded;
        available = true;
        void refresh();
        unsubscribe = loaded.subscribe({
          onJob: putJob,
          onPrinter: putPrinter,
          onConnect: () => {
            connected = true;
            void refresh();
          },
          onDisconnect: () => {
            connected = false;
            if (!stopped) void refresh();
          },
        });
      });

      const poll = setInterval(() => {
        // A service that hangs answers after more than one round of this: do not pile up questions.
        if (asking === 0 && (!connected || !reachable)) void refresh();
      }, pollWhileDisconnectedSec * 1000);

      return () => {
        stopped = true;
        clearInterval(poll);
        unsubscribe?.();
      };
    },
  };
}
