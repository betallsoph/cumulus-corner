<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, pinGrouped } from "../format.ts";
  import type { Handover } from "../api/types.ts";

  interface Props {
    handover: Handover | null;
    onClose: () => void;
  }

  let { handover, onClose }: Props = $props();
</script>

{#if handover}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-lg w-full">
      <div class="staff-code-xl">{handover.queueNumber}</div>
      <div class="text-sm mt-2">{copy.handoverQueue}</div>
      <div class="staff-pin-xl mt-6" data-testid="handover-pin">
        {pinGrouped(handover.pin)}
      </div>
      <div class="text-sm mt-2">{copy.handoverPin}</div>
      <div class="mt-4 text-sm">
        {copy.handoverExpires(clockTime(handover.expiresAt))}
      </div>
      <button type="button" class="roomio-button mt-6 w-full" onclick={onClose}>
        {copy.action.handedOver}
      </button>
    </div>
  </div>
{/if}