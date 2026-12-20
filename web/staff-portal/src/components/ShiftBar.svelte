<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import type { Shift } from "../api/types.ts";
  import { cashCollectedFromEntries } from "../shift.ts";
  import type { CashEntry } from "../api/types.ts";

  interface Props {
    shift: Shift | null;
    cashEntries: CashEntry[];
    onOpen: () => void;
    onClose: () => void;
  }

  let { shift, cashEntries, onOpen, onClose }: Props = $props();

  const collected = $derived(cashCollectedFromEntries(cashEntries));
</script>

<section class="staff-shift-bar" data-testid="shift-bar">
  {#if shift}
    <div class="staff-shift-bar__text">
      {copy.shiftBar(
        shift.staffName,
        clockTime(shift.openedAt),
        money(shift.openingAmountVnd),
        money(collected),
      )}
    </div>
    <button type="button" class="roomio-button" data-testid="shift-close-btn" onclick={onClose}>
      {copy.shiftClose}
    </button>
  {:else}
    <button
      type="button"
      class="roomio-button staff-shift-bar__open"
      data-testid="shift-open-btn"
      onclick={onOpen}
    >
      {copy.shiftOpen}
    </button>
  {/if}
</section>