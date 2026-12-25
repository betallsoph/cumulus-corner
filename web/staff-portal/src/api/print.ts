import { jsonRequest, postJson } from "./http.ts";
import { openLiveChannel } from "./live.ts";

/** Types and calls of `shared-contracts/api/print.md`, staff routes. */
export type PrintKind = "package" | "extra" | "reprint";
export type PrintState = "waiting" | "printing" | "done" | "stuck" | "cancelled";
export type PrintReason =
  | "paper_empty"
  | "paper_jam"
  | "cover_open"
  | "ink_empty"
  | "printer_offline"
  | "too_slow"
  | "unknown";

export interface PrintJob {
  id: string;
  boothNumber: number;
  sessionId: string | null;
  kind: PrintKind;
  copies: number;
  state: PrintState;
  /** Only when stuck. */
  reason: PrintReason | null;
  printerId: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  /** The first job, when kind is "reprint". */
  reprintOf: string | null;
  /** Why staff reprinted or cancelled. While stuck it may say, in Vietnamese, what staff must check. */
  note: string | null;
}

export interface PrinterStatus {
  id: string;
  name: string;
  state: "idle" | "printing" | "stopped" | "offline";
  reasons: PrintReason[];
  /** One line for the whole shop, so every printer shows the same number. */
  waitingJobs: number;
  /** Counted from the last time staff loaded paper. */
  sheetsLeft: number;
  trayCapacity: number;
  paperLow: boolean;
  inks: { name: string; percent: number | null }[];
}

export interface ReprintRequest {
  copies: number;
  note: string;
}

export interface PrintHandlers {
  onJob?: (job: PrintJob) => void;
  onPrinter?: (printer: PrinterStatus) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

export interface PrintApi {
  /** Today's jobs, with older ones that are not finished. */
  listJobs(): Promise<PrintJob[]>;
  retry(id: string): Promise<PrintJob>;
  reprint(id: string, body: ReprintRequest): Promise<PrintJob>;
  cancel(id: string, body: { note: string }): Promise<PrintJob>;
  listPrinters(): Promise<PrinterStatus[]>;
  paperLoaded(id: string, sheets: number): Promise<PrinterStatus>;
  subscribe(handlers: PrintHandlers): () => void;
}

export function httpPrintApi(base: string): PrintApi {
  const root = base.replace(/\/+$/, "");
  const job = (id: string) => `${root}/jobs/${encodeURIComponent(id)}`;

  return {
    listJobs: async () => (await jsonRequest<{ jobs: PrintJob[] }>(`${root}/jobs`)).jobs,
    retry: (id) => postJson<PrintJob>(`${job(id)}/retry`),
    reprint: (id, body) => postJson<PrintJob>(`${job(id)}/reprint`, body),
    cancel: (id, body) => postJson<PrintJob>(`${job(id)}/cancel`, body),
    listPrinters: async () =>
      (await jsonRequest<{ printers: PrinterStatus[] }>(`${root}/printers`)).printers,
    paperLoaded: (id, sheets) =>
      postJson<PrinterStatus>(`${root}/printers/${encodeURIComponent(id)}/paper-loaded`, { sheets }),
    subscribe: (handlers) =>
      openLiveChannel(`${root}/events`, {
        onConnect: handlers.onConnect,
        onDisconnect: handlers.onDisconnect,
        onEvent(event, data) {
          if (event === "print_job") handlers.onJob?.(data as PrintJob);
          else if (event === "printer") handlers.onPrinter?.(data as PrinterStatus);
        },
      }),
  };
}
