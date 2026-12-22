<script lang="ts">
  import { ApiError } from "../api/errors.ts";
  import type { UnmatchedPayment } from "../api/types.ts";
  import { noteMaxLength } from "../config.ts";
  import { copy } from "../copy.ts";
  import { money } from "../format.ts";
  import { unmatchedReasonText } from "../unmatched.ts";

  interface Props {
    payment: UnmatchedPayment | null;
    onResolve: (note: string, orderCode: string | null) => Promise<void>;
    onClose: () => void;
  }

  let { payment, onResolve, onClose }: Props = $props();

  let orderCode = $state("");
  let note = $state("");
  let error = $state<string | null>(null);
  let busy = $state(false);

  async function confirm() {
    busy = true;
    error = null;
    try {
      await onResolve(note.trim(), orderCode.trim() || null);
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.kind === "notFound") error = copy.errorPaymentOrder;
        else if (e.kind === "conflict") error = copy.errorConflict;
        else if (e.kind === "invalid") error = e.message || copy.errorInvalid;
        else if (e.kind === "unauthorized") error = copy.unauthorized;
        else error = copy.errorRetry;
      } else error = copy.errorRetry;
    } finally {
      busy = false;
    }
  }
</script>

{#if payment}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-md w-full" data-testid="resolve-payment-dialog">
      <h2 class="text-lg font-semibold mb-2">
        {copy.resolvePaymentTitle(money(payment.amountVnd))}
      </h2>
      <p class="text-sm">{unmatchedReasonText(payment)}</p>
      <p class="text-sm mb-4 break-words">
        {payment.note ? copy.unmatchedNote(payment.note) : copy.unmatchedNoteEmpty}
      </p>
      <label class="block text-sm">
        {copy.resolvePaymentCode}
        <input
          type="text"
          class="roomio-input w-full mt-1"
          maxlength="50"
          autocomplete="off"
          bind:value={orderCode}
          data-testid="resolve-payment-code"
        />
      </label>
      <p class="text-sm mt-1 mb-4">{copy.resolvePaymentHint}</p>
      <label class="block text-sm mb-2">
        {copy.noteLabel}
        <textarea
          class="roomio-input w-full mt-1 min-h-[80px]"
          maxlength={noteMaxLength}
          bind:value={note}
        ></textarea>
      </label>
      {#if error}
        <p class="text-danger text-sm mb-2">{error}</p>
      {/if}
      <div class="flex gap-2 justify-end mt-4">
        <button type="button" class="roomio-button-white" onclick={onClose}>
          {copy.dialogCancel}
        </button>
        <button
          type="button"
          class="roomio-button"
          disabled={note.trim().length === 0 || busy}
          onclick={confirm}
        >
          {copy.dialogConfirm}
        </button>
      </div>
    </div>
  </div>
{/if}
