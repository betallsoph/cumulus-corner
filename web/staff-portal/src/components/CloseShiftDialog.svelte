<script lang="ts">
  import { ApiError } from "../api/errors.ts";
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import { digitsToVnd } from "../moneyInput.ts";
  import { closeResultSummary, expectedCashVnd } from "../shift.ts";
  import type { CashEntry, Shift, ShiftCloseResult } from "../api/types.ts";
  import MoneyKeypad from "./MoneyKeypad.svelte";

  interface Props {
    open: boolean;
    shift: Shift | null;
    cashEntries: CashEntry[];
    onCloseShift: (
      countedAmountVnd: number,
      note: string | null,
    ) => Promise<ShiftCloseResult>;
    onDone: (result: ShiftCloseResult) => void;
    onDismiss: () => void;
  }

  let {
    open,
    shift,
    cashEntries,
    onCloseShift,
    onDone,
    onDismiss,
  }: Props = $props();

  let moneyDigits = $state("");
  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);
  let result = $state<ShiftCloseResult | null>(null);

  const expected = $derived(
    shift ? expectedCashVnd(shift.openingAmountVnd, cashEntries) : 0,
  );

  function entryLabel(source: CashEntry["source"]): string {
    if (source === "ticket_order") return copy.shiftEntryTicket;
    if (source === "manual_ticket") return copy.shiftEntryManual;
    return copy.shiftEntryAddon;
  }

  async function submit() {
    if (!shift) return;
    busy = true;
    error = null;
    try {
      const res = await onCloseShift(digitsToVnd(moneyDigits), note.trim() || null);
      result = res;
      onDone(res);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.kind === "conflict") error = e.message || copy.errorConflict;
        else if (e.kind === "invalid") error = e.message || copy.errorInvalid;
        else error = copy.errorRetry;
      } else error = copy.errorRetry;
    } finally {
      busy = false;
    }
  }

</script>

{#if open && (shift || result)}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-lg w-full" data-testid="close-shift-dialog">
      <h2 class="text-lg font-semibold mb-4">{copy.shiftCloseTitle}</h2>
      {#if result}
        <p class="font-medium mb-4" data-testid="close-shift-result">
          {closeResultSummary(result)}
        </p>
        <button type="button" class="roomio-button" onclick={onDismiss}>{copy.dialogConfirm}</button>
      {:else if shift}
        <div class="text-sm mb-2">
          {copy.shiftOpening}: {money(shift.openingAmountVnd)}
        </div>
        <div class="mt-2 mb-2 text-sm font-medium">{copy.shiftEntriesTitle}</div>
        <ul class="staff-shift-entries text-sm mb-2" data-testid="close-shift-entries">
          {#each cashEntries as e (e.at + e.referenceId)}
            <li>
              {entryLabel(e.source)} · {money(e.amountVnd)} ·
              <span class="tabular">{clockTime(e.at)}</span>
            </li>
          {/each}
          {#if cashEntries.length === 0}
            <li>—</li>
          {/if}
        </ul>
        <div class="font-medium mb-4">
          {copy.shiftExpected}: {money(expected)}
        </div>
        <div class="mt-2">
          <span class="text-sm">{copy.shiftCounted}</span>
          <MoneyKeypad digits={moneyDigits} onDigits={(d) => (moneyDigits = d)} />
        </div>
        <label class="block text-sm mt-4">
          {copy.noteLabel}
          <textarea class="roomio-input w-full mt-1 min-h-[60px]" bind:value={note}></textarea>
        </label>
        {#if error}
          <p class="text-danger text-sm mb-2">{error}</p>
        {/if}
        <div class="flex gap-2 justify-end mt-4">
          <button type="button" class="roomio-button-white" onclick={onDismiss}>
            {copy.dialogCancel}
          </button>
          <button
            type="button"
            class="roomio-button"
            disabled={busy || moneyDigits.length === 0}
            data-testid="close-shift-confirm"
            onclick={submit}
          >
            {copy.dialogConfirm}
          </button>
        </div>
      {/if}
    </div>
  </div>
{/if}