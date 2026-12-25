<script lang="ts">
  import { noteMaxLength } from "../config.ts";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import { clockTime } from "../format.ts";
  import { jobText, maxCopies, printErrors } from "../print.ts";
  import type { PrintJob } from "../api/print.ts";

  interface Props {
    job: PrintJob;
    onReprint: (copies: number, note: string) => Promise<unknown>;
    onClose: () => void;
  }

  let { job, onReprint, onClose }: Props = $props();

  let copies = $state(1);
  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function confirm() {
    busy = true;
    error = null;
    try {
      await onReprint(copies, note.trim());
      onClose();
    } catch (e) {
      error = errorText(e, {
        ...printErrors,
        picture_deleted: copy.reprintPictureGone,
        network: copy.reprintUnsure,
      });
    } finally {
      busy = false;
    }
  }
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <div class="roomio-window p-6 max-w-lg w-full" data-testid="reprint-dialog">
    <h2 class="text-lg font-semibold">{copy.reprintTitle(job.boothNumber)}</h2>
    <p class="text-sm mb-4 tabular">{clockTime(job.createdAt)} · {jobText(job)}</p>
    {#if job.state === "stuck"}
      <p class="mb-4">{copy.reprintStuckHint}</p>
    {/if}
    <span class="text-sm">{copy.reprintCopies}</span>
    <div class="grid grid-cols-6 gap-2 mt-1">
      {#each { length: maxCopies }, i (i)}
        <button
          type="button"
          class={copies === i + 1 ? "roomio-button" : "roomio-button-white"}
          aria-pressed={copies === i + 1}
          onclick={() => {
            copies = i + 1;
          }}
        >
          {i + 1}
        </button>
      {/each}
    </div>
    <label class="block text-sm mt-4">
      {copy.reprintReason}
      <textarea
        class="roomio-input w-full mt-1 min-h-[80px]"
        maxlength={noteMaxLength}
        bind:value={note}
      ></textarea>
    </label>
    {#if error}
      <p class="text-danger text-sm mt-2" role="status">{error}</p>
    {/if}
    <div class="flex gap-2 justify-end mt-4">
      <button type="button" class="roomio-button-white" onclick={onClose}>
        {copy.dialogCancel}
      </button>
      <button
        type="button"
        class="roomio-button"
        disabled={busy || note.trim().length === 0}
        onclick={confirm}
      >
        {copy.printReprint}
      </button>
    </div>
  </div>
</div>
