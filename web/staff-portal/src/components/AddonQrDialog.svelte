<script lang="ts">
  import { onMount } from "svelte";
  import { addonItemsDescription, addonQr, isReshoot } from "../addons.ts";
  import type { AddonOrder } from "../api/types.ts";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import TransferFacts from "./TransferFacts.svelte";

  interface Props {
    addon: AddonOrder;
    mock: boolean;
    /** Asks the server for the code. Asking again gives the same one while it still works. */
    onShow: () => Promise<void>;
    onClose: () => void;
  }

  let { addon, mock, onShow, onClose }: Props = $props();

  let busy = $state(false);
  /** The code was on screen once, so an order waiting without one means it got too old. */
  let shown = $state(false);
  let error = $state<string | null>(null);

  const bank = $derived(addonQr(addon));

  async function show() {
    busy = true;
    error = null;
    try {
      await onShow();
      shown = true;
    } catch (e) {
      error = errorText(e, { payment_offline: copy.addonNoQr });
    } finally {
      busy = false;
    }
  }

  onMount(() => void show());

  const text = $derived.by(() => {
    if (addon.status === "paid") {
      return isReshoot(addon) ? copy.reshootPaid(addon.boothNumber) : copy.addonQrPaid;
    }
    if (addon.status === "cancelled") return copy.transferCancelled;
    if (busy) return copy.addonQrLoading;
    return shown ? copy.addonQrExpired : null;
  });
  const canAsk = $derived(!busy && (addon.status === "awaiting_cash" || addon.status === "awaiting_payment"));
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <div
    class="roomio-window p-6 w-full {bank ? 'max-w-4xl' : 'max-w-md'}"
    data-testid="addon-qr-dialog"
  >
    <h2 class="text-lg font-semibold mb-4">{copy.addonQrTitle(addon.boothNumber)}</h2>
    {#if bank}
      <TransferFacts
        {bank}
        amountVnd={addon.totalVnd}
        {mock}
        what={{ label: copy.tableItems, text: addonItemsDescription(addon) }}
        keptUntil={bank.expiresAt}
      >
        <p class="font-medium" role="status">{copy.addonQrWaiting}</p>
        <p class="text-sm mt-2">{copy.addonQrCloseHint}</p>
      </TransferFacts>
    {:else if text}
      <p role="status" data-testid="addon-qr-result">{text}</p>
    {/if}
    {#if error}
      <p class="text-danger text-sm mt-2">{error}</p>
    {/if}
    <div class="flex gap-2 justify-end mt-6">
      <button
        type="button"
        class={bank || !canAsk ? "roomio-button" : "roomio-button-white"}
        onclick={onClose}
      >
        {copy.dialogClose}
      </button>
      {#if !bank && canAsk}
        <button type="button" class="roomio-button" onclick={show}>{copy.actionAddonQr}</button>
      {/if}
    </div>
  </div>
</div>
