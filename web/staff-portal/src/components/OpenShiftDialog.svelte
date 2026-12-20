<script lang="ts">
  import { ApiError } from "../api/errors.ts";
  import { copy } from "../copy.ts";
  import { digitsToVnd } from "../moneyInput.ts";
  import MoneyKeypad from "./MoneyKeypad.svelte";

  interface Props {
    open: boolean;
    onOpen: (staffName: string, openingAmountVnd: number) => Promise<void>;
    onClose: () => void;
  }

  let { open, onOpen, onClose }: Props = $props();

  // Starts empty: each shift records who is on duty.
  let staffName = $state("");
  // Starts empty on purpose: staff must count the drawer and type the amount.
  let moneyDigits = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  const valid = $derived(
    staffName.trim().length > 0 && moneyDigits.length > 0 && digitsToVnd(moneyDigits) >= 0,
  );

  async function submit() {
    if (!valid) return;
    busy = true;
    error = null;
    try {
      await onOpen(staffName.trim(), digitsToVnd(moneyDigits));
      onClose();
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

{#if open}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-md w-full" data-testid="open-shift-dialog">
      <h2 class="text-lg font-semibold mb-4">{copy.shiftOpenTitle}</h2>
      <label class="block text-sm mb-2">
        {copy.shiftStaffName}
        <input class="roomio-input w-full mt-1" bind:value={staffName} />
      </label>
      <div class="mt-4">
        <span class="text-sm">{copy.shiftOpening}</span>
        <MoneyKeypad digits={moneyDigits} onDigits={(d) => (moneyDigits = d)} />
      </div>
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
          disabled={!valid || busy}
          data-testid="open-shift-confirm"
          onclick={submit}
        >
          {copy.dialogConfirm}
        </button>
      </div>
    </div>
  </div>
{/if}