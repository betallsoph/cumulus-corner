<script lang="ts">
  import { skipBannerText } from "../checklists.ts";
  import { alertBannerText } from "../shift.ts";
  import type { Shift, StaffAlert } from "../api/types.ts";

  interface Props {
    alerts: StaffAlert[];
    shiftsToday: Shift[];
  }

  let { alerts, shiftsToday }: Props = $props();

  const newestFirst = $derived(
    [...alerts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  );

  // One line for each kind: a skipped checklist item must not hide money that is missing.
  const difference = $derived.by(() => {
    const first = newestFirst.find((a) => a.type !== "checklist_skip");
    if (!first) return null;
    const shift =
      shiftsToday.find((s) => s.id === first.shiftId) ??
      ({ staffName: "—" } as Shift);
    return alertBannerText(first, shift.staffName);
  });
  const skipped = $derived(newestFirst.find((a) => a.type === "checklist_skip"));
</script>

{#if difference}
  <div class="staff-alert-banner" data-testid="alert-banner">
    {difference}
  </div>
{/if}
{#if skipped}
  <div class="staff-alert-banner" data-testid="skip-banner">
    {skipBannerText(skipped)}
  </div>
{/if}
