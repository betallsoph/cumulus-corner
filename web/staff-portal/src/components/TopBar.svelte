<script lang="ts">
  import { onMount } from "svelte";
  import { copy } from "../copy.ts";
  import { clockTimeSeconds } from "../format.ts";
  import { now } from "../clock.ts";
  import type { StaffStatus } from "../api/types.ts";

  interface Props {
    status: StaffStatus | null;
    connected: boolean;
    lastUpdateIso: string | null;
    hasOpenShift: boolean;
    onManual: () => void;
  }

  let { status, connected, lastUpdateIso, hasOpenShift, onManual }: Props = $props();

  let tick = $state(0);

  onMount(() => {
    const t = setInterval(() => {
      tick += 1;
    }, 1000);
    return () => clearInterval(t);
  });

  const shop = $derived(
    status ? copy.shopLabel(status.shop.name, status.shop.code) : "—",
  );
  const bank = $derived(status?.paymentOnline ? copy.bankNormal : copy.bankOff);
  const queue = $derived(
    status?.queue != null
      ? copy.queue(status.queue.groupsWaiting, status.queue.estimatedMinutes)
      : copy.queueUnknown,
  );
  const clock = $derived.by(() => {
    void tick;
    return clockTimeSeconds(now().toISOString());
  });
  const conn = $derived(
    connected
      ? copy.connectionLive
      : copy.connectionDown(
          lastUpdateIso ? clockTimeSeconds(lastUpdateIso) : "—",
        ),
  );
</script>

<header class="staff-topbar" data-testid="staff-top-bar">
  <div class="staff-topbar__shop">{shop}</div>
  <div class={status?.paymentOnline === false ? "staff-topbar__bank--off" : ""}>
    {bank}
  </div>
  <div data-testid="topbar-queue">{queue}</div>
  <div class="tabular font-medium" data-testid="topbar-clock">{clock}</div>
  <div
    class={connected ? "" : "staff-topbar__conn--off"}
    data-testid="topbar-connection"
  >
    {conn}
  </div>
  {#if hasOpenShift}
    <button
      type="button"
      class="roomio-button"
      style="margin-left: auto"
      data-testid="manual-ticket-btn"
      onclick={onManual}
    >
      {copy.manualTicket}
    </button>
  {:else}
    <span class="staff-no-shift-msg" style="margin-left: auto" data-testid="manual-no-shift">
      {copy.noOpenShiftCash}
    </span>
  {/if}
</header>