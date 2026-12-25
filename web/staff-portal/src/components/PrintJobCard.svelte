<script lang="ts">
  import { copy } from "../copy.ts";
  import { waitingWarnMin } from "../config.ts";
  import { errorText } from "../errorText.ts";
  import { clockTime, waitedFor } from "../format.ts";
  import { jobText, printErrors, printerName, problemText } from "../print.ts";
  import type { PrinterStatus, PrintJob } from "../api/print.ts";

  interface Props {
    job: PrintJob;
    printers: PrinterStatus[];
    nowMs: number;
    onRetry: (job: PrintJob) => Promise<PrintJob>;
    onReprint: (job: PrintJob) => void;
    onCancel: (job: PrintJob) => void;
  }

  let { job, printers, nowMs, onRetry, onReprint, onCancel }: Props = $props();

  let busy = $state(false);
  let error = $state<string | null>(null);

  const problem = $derived(problemText(job.reason));
  const printer = $derived(printerName(printers, job.printerId));
  const waitMin = $derived(Math.floor((nowMs - new Date(job.createdAt).getTime()) / 60_000));

  /** Asks nothing first: the server gives a job to a printer again only if no printer has it any more. */
  async function retry() {
    busy = true;
    error = null;
    try {
      const answer = await onRetry(job);
      if (answer.state === "stuck") error = copy.printStillStuck;
    } catch (e) {
      error = errorText(e, printErrors);
    } finally {
      busy = false;
    }
  }
</script>

<div class="roomio-card staff-card p-4" data-testid={`needs-print-${job.id}`}>
  <div class="font-medium text-base">{problem.title}</div>
  <div class="mt-1">{problem.todo}</div>
  {#if job.note}
    <div class="mt-1 font-medium break-words">{copy.printNote(job.note)}</div>
  {/if}
  <div class="text-sm mt-2">{jobText(job)}</div>
  {#if printer}
    <div class="text-sm mt-1">{printer}</div>
  {/if}
  <div class="text-sm mt-1 tabular">{clockTime(job.createdAt)}</div>
  <div class="text-sm mt-1 tabular {waitMin >= waitingWarnMin ? 'staff-wait--warn' : ''}">
    {waitedFor(job.createdAt, nowMs)}
  </div>
  {#if error}
    <p class="text-danger text-sm mt-2" role="status">{error}</p>
  {/if}
  <button type="button" class="roomio-button mt-3 w-full" disabled={busy} onclick={retry}>
    {copy.printRetry}
  </button>
  <div class="flex gap-2 mt-2">
    <button type="button" class="roomio-button-white flex-1" onclick={() => onReprint(job)}>
      {copy.printReprint}
    </button>
    <button type="button" class="roomio-button-white flex-1" onclick={() => onCancel(job)}>
      {copy.printCancel}
    </button>
  </div>
</div>
