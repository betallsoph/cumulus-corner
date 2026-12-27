<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Bank } from "../api/types.ts";
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import { vietQrAccount } from "../vietqr.ts";
  import QrCode from "./QrCode.svelte";

  interface Props {
    bank: Bank;
    amountVnd: number;
    discountVnd?: number | null;
    mock: boolean;
    /** What the money is for: a label and its text. */
    what: { label: string; text: string };
    /** Until when the money is awaited. */
    keptUntil: string;
    /** What happens next, under the facts. */
    children: Snippet;
  }

  let { bank, amountVnd, discountVnd = null, mock, what, keptUntil, children }: Props = $props();

  const account = $derived(vietQrAccount(bank.qrPayload));
</script>

<div class="staff-transfer">
  <div>
    <QrCode payload={bank.qrPayload} />
    {#if mock}
      <p class="text-center text-danger text-sm">{copy.transferMock}</p>
    {/if}
  </div>
  <div>
    <div class="staff-transfer__amount" data-testid="transfer-amount">{money(amountVnd)}</div>
    {#if discountVnd}
      <div class="text-sm">{copy.discounted(money(discountVnd))}</div>
    {/if}
    <dl class="staff-transfer__facts">
      <dt>{copy.transferNote}</dt>
      <dd class="font-semibold" data-testid="transfer-note">{bank.transferNote}</dd>
      {#if account}
        <dt>{copy.transferAccount}</dt>
        <dd class="tabular" data-testid="transfer-account">{account.number}</dd>
        <dt>{copy.transferBank}</dt>
        <dd>{account.bank}</dd>
      {/if}
      <dt>{what.label}</dt>
      <dd>{what.text}</dd>
      <dt>{copy.transferKeptUntil}</dt>
      <dd class="tabular">{clockTime(keptUntil)}</dd>
    </dl>
    {@render children()}
  </div>
</div>
