<script lang="ts">
  import { copy } from "../copy.ts";
  import {
    appendMoneyDigit,
    clearMoneyDigits,
    deleteMoneyDigit,
    formatVndDigits,
  } from "../moneyInput.ts";

  interface Props {
    digits: string;
    onDigits: (digits: string) => void;
  }

  let { digits, onDigits }: Props = $props();

  const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
  const display = $derived(formatVndDigits(digits));
</script>

<div class="staff-money-display tabular font-medium text-lg" data-testid="money-display">
  {display || "0đ"}
</div>
<div class="staff-keypad" role="group" data-testid="money-keypad">
  {#each DIGITS as d (d)}
    <button
      type="button"
      class="staff-keypad__key roomio-button-white tabular"
      onclick={() => onDigits(appendMoneyDigit(digits, d))}
    >
      {d}
    </button>
  {/each}
  <button
    type="button"
    class="staff-keypad__key roomio-button-white"
    onclick={() => onDigits(clearMoneyDigits())}
  >
    {copy.keypadClear}
  </button>
  <button
    type="button"
    class="staff-keypad__key roomio-button-white tabular"
    onclick={() => onDigits(appendMoneyDigit(digits, "0"))}
  >
    0
  </button>
  <button
    type="button"
    class="staff-keypad__key roomio-button-white"
    onclick={() => onDigits(deleteMoneyDigit(digits))}
  >
    {copy.keypadDelete}
  </button>
</div>