<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import type { Shift, ShiftCloseResult } from "../api/types.ts";
  import { cashCollectedFromEntries } from "../shift.ts";

  interface Props {
    shifts: Shift[];
    closeSummaries: ShiftCloseResult[];
  }

  let { shifts, closeSummaries }: Props = $props();

  const rows = $derived(
    [...shifts].sort(
      (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
    ),
  );

  function summaryFor(id: string): ShiftCloseResult | undefined {
    return closeSummaries.find((s) => s.shift.id === id);
  }
</script>

<section class="staff-today-shifts" data-testid="today-shifts">
  <h2 class="staff-column__title">{copy.todayShiftsTitle}</h2>
  <table class="staff-table">
    <thead>
      <tr>
        <th>{copy.shiftStaffName}</th>
        <th>{copy.tableTime}</th>
        <th>{copy.shiftOpening}</th>
        <th>{copy.shiftCollected}</th>
        <th>{copy.shiftExpected}</th>
        <th>{copy.shiftCounted}</th>
        <th>{copy.shiftDifference}</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as sh (sh.id)}
        {@const summary = summaryFor(sh.id)}
        <tr data-testid={`today-shift-${sh.id}`}>
          <td>{sh.staffName}</td>
          <td class="tabular">{clockTime(sh.openedAt)}</td>
          <td>{money(sh.openingAmountVnd)}</td>
          <td>
            {summary ? money(cashCollectedFromEntries(summary.entries)) : "—"}
          </td>
          <td>{summary ? money(summary.expectedAmountVnd) : "—"}</td>
          <td>
            {sh.countedAmountVnd != null
              ? money(sh.countedAmountVnd)
              : summary
                ? money(summary.countedAmountVnd)
                : "—"}
          </td>
          <td>
            {summary ? money(summary.differenceVnd) : "—"}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>