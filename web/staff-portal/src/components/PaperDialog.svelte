<script lang="ts">
  import { untrack } from "svelte";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import { printErrors } from "../print.ts";
  import type { PrinterStatus } from "../api/print.ts";

  interface Props {
    printer: PrinterStatus;
    onLoaded: (sheets: number) => Promise<unknown>;
    onClose: () => void;
  }

  let { printer, onLoaded, onClose }: Props = $props();

  // Staff nearly always fill the tray, so a full one is the answer they only have to confirm.
  let typed = $state(untrack(() => String(printer.trayCapacity)));
  let busy = $state(false);
  let error = $state<string | null>(null);

  const sheets = $derived(Number(typed));
  const valid = $derived(sheets >= 1 && sheets <= printer.trayCapacity);

  async function confirm(e: SubmitEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    busy = true;
    error = null;
    try {
      await onLoaded(sheets);
      onClose();
    } catch (err) {
      error = errorText(err, { ...printErrors, notFound: copy.printerUnknown });
    } finally {
      busy = false;
    }
  }
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <form class="roomio-window p-6 max-w-md w-full" data-testid="paper-dialog" onsubmit={confirm}>
    <h2 class="text-lg font-semibold mb-4">{copy.paperTitle(printer.name)}</h2>
    <label class="block text-sm">
      {copy.paperCount}
      <input
        type="text"
        inputmode="numeric"
        class="roomio-input w-full mt-1 tabular"
        maxlength="3"
        autocomplete="off"
        value={typed}
        oninput={(e) => {
          typed = e.currentTarget.value.replace(/\D/g, "");
          e.currentTarget.value = typed;
        }}
      />
    </label>
    <p class="text-sm mt-1 {valid || typed === '' ? '' : 'text-danger'}">
      {copy.paperHint(printer.trayCapacity)}
    </p>
    {#if error}
      <p class="text-danger text-sm mt-2" role="status">{error}</p>
    {/if}
    <div class="flex gap-2 justify-end mt-4">
      <button type="button" class="roomio-button-white" onclick={onClose}>
        {copy.dialogCancel}
      </button>
      <button type="submit" class="roomio-button" disabled={!valid || busy}>
        {copy.paperLoaded}
      </button>
    </div>
  </form>
</div>
