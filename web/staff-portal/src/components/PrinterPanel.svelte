<script lang="ts">
  import { copy } from "../copy.ts";
  import { inkText, paperText, shownReasons } from "../print.ts";
  import type { PrinterStatus } from "../api/print.ts";

  interface Props {
    printers: PrinterStatus[];
    reachable: boolean;
    onPaperLoaded: (printer: PrinterStatus) => void;
    onOpenJobs: () => void;
  }

  let { printers, reachable, onPaperLoaded, onOpenJobs }: Props = $props();
</script>

<section class="staff-column" data-testid="printer-panel">
  <h2 class="staff-column__title">{copy.columnPrinters}</h2>
  {#if !reachable}
    <p class="text-danger mb-2" role="status" data-testid="print-down">{copy.printDown}</p>
  {/if}
  <div class="flex flex-col gap-3 staff-printers">
    {#each printers as p (p.id)}
      {@const broken = p.state === "stopped" || p.state === "offline"}
      {@const inks = inkText(p)}
      <div class="roomio-card p-4" data-testid={`printer-${p.id}`}>
        <div class="font-medium">{p.name}</div>
        <div class={broken ? "text-danger" : ""}>{copy.printerState[p.state]}</div>
        {#each shownReasons(p) as reason (reason)}
          <div class="text-danger font-medium">{reason}</div>
        {/each}
        <div class="mt-1 tabular {p.paperLow ? 'text-danger font-medium' : ''}">{paperText(p)}</div>
        {#if inks}
          <div class="text-sm mt-1 tabular">{copy.inkLeft(inks)}</div>
        {/if}
        {#if p.waitingJobs > 0}
          <div class="text-sm mt-1">{copy.printWaiting(p.waitingJobs)}</div>
        {/if}
        <button
          type="button"
          class="{p.paperLow ? 'roomio-button' : 'roomio-button-white'} mt-3 w-full"
          onclick={() => onPaperLoaded(p)}
        >
          {copy.paperLoaded}
        </button>
      </div>
    {:else}
      {#if reachable}
        <p>{copy.printerNone}</p>
      {/if}
    {/each}
    <button type="button" class="roomio-button-white w-full" onclick={onOpenJobs}>
      {copy.printJobsOpen}
    </button>
  </div>
</section>
