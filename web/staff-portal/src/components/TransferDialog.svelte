<script lang="ts">
  import { untrack } from "svelte";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import { clockTime, money, paymentReceivedVnd } from "../format.ts";
  import type { StaffOrder } from "../api/types.ts";
  import { vietQrAccount } from "../vietqr.ts";
  import QrCode from "./QrCode.svelte";

  interface Props {
    order: StaffOrder;
    packageName: string;
    mock: boolean;
    /** Opens the ticket code. Called once by itself when the money is in. */
    onReveal: () => Promise<void>;
    onCancelOrder: () => void;
    onClose: () => void;
  }

  let { order, packageName, mock, onReveal, onCancelOrder, onClose }: Props = $props();

  let busy = $state(false);
  let error = $state<string | null>(null);

  const account = $derived(order.bank ? vietQrAccount(order.bank.qrPayload) : null);
  const paid = $derived(order.ticket != null);

  async function reveal() {
    busy = true;
    error = null;
    try {
      await onReveal();
    } catch (e) {
      error = errorText(e, { conflict: copy.transferCodeGone });
    } finally {
      busy = false;
    }
  }

  $effect(() => {
    if (paid) untrack(() => void reveal());
  });

  const endedText = $derived.by(() => {
    if (order.status === "wrong_amount") {
      return copy.transferWrongAmount(money(paymentReceivedVnd(order) ?? 0), money(order.amountVnd));
    }
    if (order.status === "expired") return copy.transferExpired;
    if (order.status === "cancelled") return copy.transferCancelled;
    return copy.transferLate;
  });
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <div
    class="roomio-window p-6 w-full {order.bank ? 'max-w-4xl' : 'max-w-md'}"
    data-testid="transfer-dialog"
  >
    <h2 class="text-lg font-semibold mb-4">
      {order.bank ? copy.transferTitle(order.code) : copy.transferEndedTitle(order.code)}
    </h2>
    {#if order.bank}
      <div class="staff-transfer">
        <div>
          <QrCode payload={order.bank.qrPayload} />
          {#if mock}
            <p class="text-center text-danger text-sm">{copy.transferMock}</p>
          {/if}
        </div>
        <div>
          <div class="staff-transfer__amount" data-testid="transfer-amount">{money(order.amountVnd)}</div>
          {#if order.discountVnd}
            <div class="text-sm">{copy.discounted(money(order.discountVnd))}</div>
          {/if}
          <dl class="staff-transfer__facts">
            <dt>{copy.transferNote}</dt>
            <dd class="font-semibold" data-testid="transfer-note">{order.bank.transferNote}</dd>
            {#if account}
              <dt>{copy.transferAccount}</dt>
              <dd class="tabular" data-testid="transfer-account">{account.number}</dd>
              <dt>{copy.transferBank}</dt>
              <dd>{account.bank}</dd>
            {/if}
            <dt>{copy.detailPackage}</dt>
            <dd>{packageName} · {order.people} {copy.peopleUnit}</dd>
            <dt>{copy.transferKeptUntil}</dt>
            <dd class="tabular">{clockTime(order.expiresAt)}</dd>
          </dl>
          <p class="font-medium" role="status">{copy.transferWaiting}</p>
          <p class="text-sm mt-2">{copy.transferCloseHint}</p>
        </div>
      </div>
      <div class="flex gap-2 justify-end mt-6">
        <button type="button" class="roomio-button-white" onclick={onCancelOrder}>
          {copy.action.cancelOrder}
        </button>
        <button type="button" class="roomio-button" onclick={onClose}>{copy.dialogClose}</button>
      </div>
    {:else}
      <p role="status" data-testid="transfer-result">{paid ? copy.transferPaid : endedText}</p>
      {#if error}
        <p class="text-danger text-sm mt-2">{error}</p>
      {/if}
      <div class="flex gap-2 justify-end mt-6">
        <button type="button" class="roomio-button-white" onclick={onClose}>
          {copy.dialogClose}
        </button>
        {#if paid}
          <button type="button" class="roomio-button" disabled={busy} onclick={reveal}>
            {copy.action.revealPin}
          </button>
        {/if}
      </div>
    {/if}
  </div>
</div>
