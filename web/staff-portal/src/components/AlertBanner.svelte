<script lang="ts">
  import { alertBannerText } from "../shift.ts";
  import type { DiscrepancyAlert, Shift } from "../api/types.ts";

  interface Props {
    alerts: DiscrepancyAlert[];
    shiftsToday: Shift[];
  }

  let { alerts, shiftsToday }: Props = $props();

  const reportAlerts = $derived(
    [...alerts]
      .filter((a) => a.type === "close" || a.type === "handover")
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
  );

  const banner = $derived.by(() => {
    const first = reportAlerts[0];
    if (!first) return null;
    const shift =
      shiftsToday.find((s) => s.id === first.shiftId) ??
      ({ staffName: "—" } as Shift);
    return { text: alertBannerText(first, shift.staffName), id: first.id };
  });
</script>

{#if banner}
  <div class="staff-alert-banner" data-testid="alert-banner">
    {banner.text}
  </div>
{/if}