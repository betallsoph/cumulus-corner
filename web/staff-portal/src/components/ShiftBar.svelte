<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import type { Shift } from "../api/types.ts";

  interface Props {
    shift: Shift | null;
    cashCollectedVnd: number;
    onOpen: () => void;
    onClose: () => void;
  }

  let { shift, cashCollectedVnd, onOpen, onClose }: Props = $props();
</script>

<section class="staff-shift-bar" data-testid="shift-bar">
  {#if shift}
    <div class="staff-shift-bar__text">
      {copy.shiftBar(
        shift.staffName,
        clockTime(shift.openedAt),
        money(shift.openingAmountVnd),
        money(cashCollectedVnd),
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