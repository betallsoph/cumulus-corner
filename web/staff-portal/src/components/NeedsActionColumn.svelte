<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money, paymentReceivedVnd, waitedFor } from "../format.ts";
  import { mainAction, needsActionSort, reasonText } from "../orders.ts";
  import type { Catalog, StaffOrder } from "../api/types.ts";
  import { waitingWarnMin } from "../config.ts";
  import { now } from "../clock.ts";

  interface Props {
    orders: StaffOrder[];
    catalog: Catalog | null;
    selectedId: string | null;
    onSelect: (id: string) => void;
    onMainAction: (
      order: StaffOrder,
      action: NonNullable<ReturnType<typeof mainAction>>,
    ) => void;
  }

  let { orders, catalog, selectedId, onSelect, onMainAction }: Props = $props();

  const list = $derived(needsActionSort(orders));
  const nowMs = $derived(now().getTime());

  function packageName(packageId: string): string {
    const p = catalog?.packages.find((x) => x.id === packageId);
    return p?.name.vi ?? packageId;
  }

  function actionCopy(action: NonNullable<ReturnType<typeof mainAction>>): string {
    const key =
      action === "confirmCash"
        ? "confirmCash"
        : action === "issueTicket"
          ? "issueTicket"
          : "resolve";
    return copy.action[key];
  }
</script>

<section class="staff-column" data-testid="needs-action-column">
  <h2 class="staff-column__title">{copy.columnNeedsAction}</h2>
  <div class="staff-column__scroll">
    {#if list.length === 0}
      <p>{copy.needsActionEmpty}</p>
    {:else}
      {#each list as o (o.id)}
        {@const action = mainAction(o)}
        {@const waitMin = Math.floor(
          (nowMs - new Date(o.createdAt).getTime()) / 60_000,
        )}
        {@const waitClass = waitMin >= waitingWarnMin ? "staff-wait--warn" : ""}
        {@const received = paymentReceivedVnd(o)}
        {@const showAmountSplit =
          o.needsActionReason === "wrong_amount" ||
          (o.needsActionReason === "duplicate" && received != null)}
        <div
          class="roomio-card staff-card p-4 {selectedId === o.id ? 'staff-card--selected' : ''}"
          data-testid={`needs-card-${o.code}`}
          role="button"
          tabindex="0"
          onclick={() => onSelect(o.id)}
          onkeydown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(o.id);
            }
          }}
        >
          <div class="staff-card__code">{o.code}</div>
          <div class="mt-1">{reasonText(o)}</div>
          <div class="text-sm mt-2">
            {packageName(o.packageId)} · {o.people} {copy.peopleUnit}
          </div>
          {#if showAmountSplit && received != null}
            <div class="font-medium mt-1">
              {copy.cardAmountReceived} {money(received)}
            </div>
            <div class="font-medium mt-1">
              {copy.cardAmountPrice} {money(o.amountVnd)}
            </div>
          {:else}
            <div class="font-medium mt-1">
              {money(received != null ? received : o.amountVnd)}
            </div>
          {/if}
          <div class="text-sm mt-1 tabular">{clockTime(o.createdAt)}</div>
          <div class="text-sm mt-1 tabular {waitClass}">
            {waitedFor(o.createdAt, nowMs)}
          </div>
          {#if action}
            <button
              type="button"
              class="roomio-button mt-3 w-full"
              onclick={(e) => {
                e.stopPropagation();
                onMainAction(o, action);
              }}
            >
              {actionCopy(action)}
            </button>
          {/if}
        </div>
      {/each}
    {/if}
  </div>
</section>