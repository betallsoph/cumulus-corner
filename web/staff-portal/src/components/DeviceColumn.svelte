<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime } from "../format.ts";
  import { screenLabel } from "../orders.ts";
  import type { DeviceStatus } from "../api/types.ts";

  interface Props {
    devices: DeviceStatus[];
    onReset: (device: DeviceStatus) => void;
  }

  let { devices, onReset }: Props = $props();
</script>

<section class="staff-column staff-column--pane" data-testid="device-column">
  <h2 class="staff-column__title">{copy.columnIpads}</h2>
  <div class="staff-column__scroll">
    {#each devices as d (d.id)}
      <div class="roomio-card p-4 mb-3" data-testid={`device-${d.id}`}>
        <div class="font-medium">{d.name}</div>
        <div class={d.online ? "" : "staff-topbar__conn--off"}>
          {d.online ? copy.deviceOnline : copy.deviceOffline}
        </div>
        {#if d.screen}
          <div class="text-sm mt-1">{screenLabel(d.screen)}</div>
        {/if}
        {#if d.orderCode}
          <div class="text-sm">{d.orderCode}</div>
        {/if}
        {#if d.lastSeenAt}
          <div class="text-sm tabular">{clockTime(d.lastSeenAt)}</div>
        {/if}
        {#if d.build}
          <div class="text-xs text-gray-500">{d.build}</div>
        {/if}
        {#if d.resetPending}
          <div class="text-sm mt-1">{copy.deviceResetPending}</div>
        {/if}
        <button
          type="button"
          class="roomio-button-white mt-3 w-full"
          disabled={d.resetPending}
          onclick={() => onReset(d)}
        >
          {copy.action.resetIpad}
        </button>
      </div>
    {/each}
  </div>
</section>