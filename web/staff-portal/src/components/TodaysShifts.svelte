<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import type { Shift } from "../api/types.ts";

  interface Props {
    shifts: Shift[];
  }

  let { shifts }: Props = $props();

  const rows = $derived(
    [...shifts].sort(
      (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
    ),
  );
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
        <tr data-testid={`today-shift-${sh.id}`}>
          <td>{sh.staffName}</td>
          <td class="tabular">{clockTime(sh.openedAt)}</td>
          <td>{money(sh.openingAmountVnd)}</td>
          <td>{money(sh.cashCollectedVnd)}</td>
          <td>
            {sh.expectedAmountVnd != null ? money(sh.expectedAmountVnd) : "—"}
          </td>
          <td>
            {sh.countedAmountVnd != null ? money(sh.countedAmountVnd) : "—"}
          </td>
          <td>
            {sh.differenceVnd != null ? money(sh.differenceVnd) : "—"}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>