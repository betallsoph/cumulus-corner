<script lang="ts">
  import { statusGroup, statusLabel } from "../orders.ts";
  import type { OrderStatus } from "../api/types.ts";

  const groupClass = {
    needs: "label-needs",
    done: "label-done",
    ended: "label-ended",
    error: "label-error",
  } as const;

  interface Props {
    status: OrderStatus;
  }

  let { status }: Props = $props();
  const group = $derived(statusGroup(status));
</script>

<span class="roomio-label {groupClass[group]}">{statusLabel(status)}</span>