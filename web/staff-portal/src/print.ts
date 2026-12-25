import type { PrintJob, PrinterStatus, PrintReason, PrintState } from "./api/print.ts";
import { copy } from "./copy.ts";

/** The most copies one request may ask for. */
export const maxCopies = 12;

/** The server has the picture again only for these two; the others are on their way or called off. */
export function canReprint(job: PrintJob): boolean {
  return job.state === "done" || job.state === "stuck";
}

/** Jobs that need staff, the one that has waited longest first. */
export function stuckJobs(jobs: PrintJob[]): PrintJob[] {
  return jobs
    .filter((j) => j.state === "stuck")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function newestFirst(jobs: PrintJob[]): PrintJob[] {
  return [...jobs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/** A reason this board does not know yet still gets a card that staff can act on. */
export function problemText(reason: PrintReason | null): { title: string; todo: string } {
  return copy.printProblem[reason ?? "unknown"] ?? copy.printProblem.unknown;
}

/** What to show under the printer's state, which already says that it is not connected. */
export function shownReasons(p: PrinterStatus): string[] {
  const reasons = p.state === "offline" ? p.reasons.filter((r) => r !== "printer_offline") : p.reasons;
  return [...new Set(reasons.map((r) => problemText(r).title))];
}

/** Null while no printer holds the job: it waited too long because none could print. */
export function printerName(printers: PrinterStatus[], id: string | null): string | null {
  return printers.find((p) => p.id === id)?.name ?? null;
}

/** The count of an empty tray says enough: the printer itself reports that the paper is out. */
export function paperText(p: PrinterStatus): string {
  const count = copy.paperLeft(p.sheetsLeft, p.trayCapacity);
  return p.paperLow && p.sheetsLeft > 0 ? `${count}, ${copy.paperLow}` : count;
}

/** How staff recognise a job, which has no short code: booth, kind and number of copies. */
export function jobText(job: PrintJob): string {
  return [copy.printBooth(job.boothNumber), copy.printKind[job.kind], copy.printCopies(job.copies)].join(
    " · ",
  );
}

/** Words of a print dialog for errors that the board's usual words describe as an order. */
export const printErrors = {
  conflict: copy.errorPrintConflict,
  notFound: copy.errorPrintNotFound,
};

/** Only the inks whose level the printer tells. */
export function inkText(p: PrinterStatus): string {
  return p.inks
    .filter((ink) => ink.percent != null)
    .map((ink) => `${ink.name} ${ink.percent}%`)
    .join(", ");
}

export const printStateClass: Record<PrintState, string> = {
  waiting: "label-needs",
  printing: "label-needs",
  done: "label-done",
  stuck: "label-error",
  cancelled: "label-ended",
};
