<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime } from "../format.ts";
  import { canReprint, newestFirst, printStateClass, problemText } from "../print.ts";
  import type { PrintJob } from "../api/print.ts";

  interface Props {
    jobs: PrintJob[];
    reachable: boolean;
    onReprint: (job: PrintJob) => void;
    onClose: () => void;
  }

  let { jobs, reachable, onReprint, onClose }: Props = $props();

  const rows = $derived(newestFirst(jobs));
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <div class="roomio-window p-6 max-w-5xl w-full" data-testid="print-jobs-dialog">
    <h2 class="text-lg font-semibold mb-4">{copy.printJobsTitle}</h2>
    {#if !reachable}
      <p class="text-danger mb-4" role="status">{copy.printDown}</p>
    {/if}
    {#if rows.length > 0}
      <div class="staff-print-jobs">
        <table class="staff-table">
          <thead>
            <tr>
              <th>{copy.tableTime}</th>
              <th>{copy.tableBooth}</th>
              <th>{copy.tableKind}</th>
              <th>{copy.tableCopies}</th>
              <th>{copy.tableStatus}</th>
              <th>{copy.tableNote}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as job (job.id)}
              <tr data-testid={`print-job-${job.id}`}>
                <td class="tabular">{clockTime(job.createdAt)}</td>
                <td>{job.boothNumber}</td>
                <td>{copy.printKind[job.kind]}</td>
                <td class="tabular">{job.copies}</td>
                <td>
                  <span class="roomio-label {printStateClass[job.state]}">
                    {copy.printState[job.state]}
                  </span>
                  {#if job.reason}
                    <div class="text-sm">{problemText(job.reason).title}</div>
                  {/if}
                </td>
                <td class="staff-print-jobs__note">{job.note ?? ""}</td>
                <td>
                  {#if canReprint(job)}
                    <button type="button" class="roomio-button-white" onclick={() => onReprint(job)}>
                      {copy.printReprint}
                    </button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if reachable}
      <p>{copy.printJobsEmpty}</p>
    {/if}
    <div class="flex gap-2 justify-end mt-4">
      <button type="button" class="roomio-button" onclick={onClose}>{copy.dialogClose}</button>
    </div>
  </div>
</div>
