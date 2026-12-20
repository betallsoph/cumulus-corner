<script lang="ts">
  import { copy } from "../copy.ts";
  import { addonAwaitingCash, addonCardHeadline } from "../addons.ts";
  import { clockTime, money, paymentReceivedVnd, waitedFor } from "../format.ts";
  import { mainAction, needsActionSort, reasonText } from "../orders.ts";
  import type { AddonOrder, Catalog, StaffOrder } from "../api/types.ts";
  import { addonWaitingWarnMin, waitingWarnMin } from "../config.ts";
  import { now } from "../clock.ts";

  type NeedsItem =
    | { kind: "order"; order: StaffOrder }
    | { kind: "addon"; addon: AddonOrder };

  interface Props {
    orders: StaffOrder[];
    addons: AddonOrder[];
    catalog: Catalog | null;
    selectedId: string | null;
    hasOpenShift: boolean;
    onSelect: (id: string) => void;
    onMainAction: (
      order: StaffOrder,
      action: NonNullable<ReturnType<typeof mainAction>>,
    ) => void;
    onAddonAction: (addon: AddonOrder, action: "confirm" | "cancel") => void;
  }

  let {
    orders,
    addons,
    catalog,
    selectedId,
    hasOpenShift,
    onSelect,
    onMainAction,
    onAddonAction,
  }: Props = $props();

  const orderList = $derived(needsActionSort(orders));
  const addonList = $derived(addonAwaitingCash(addons));
  const nowMs = $derived(now().getTime());

  const list = $derived.by((): NeedsItem[] => {
    const items: NeedsItem[] = [
      ...orderList.map((order) => ({ kind: "order" as const, order })),
      ...addonList.map((addon) => ({ kind: "addon" as const, addon })),
    ];
    return items.sort((a, b) => {
      const ta =
        a.kind === "order"
          ? new Date(a.order.createdAt).getTime()
          : new Date(a.addon.createdAt).getTime();
      const tb =
        b.kind === "order"
          ? new Date(b.order.createdAt).getTime()
          : new Date(b.addon.createdAt).getTime();
      return ta - tb;
    });
  });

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

<section class="staff-column staff-column--pane" data-testid="needs-action-column">
  <h2 class="staff-column__title">{copy.columnNeedsAction}</h2>
  <div class="staff-column__scroll">
    {#if list.length === 0}
      <p>{copy.needsActionEmpty}</p>
    {:else}
      {#each list as item (item.kind === "order" ? item.order.id : item.addon.id)}
        {#if item.kind === "order"}
          {@const o = item.order}
          {@const action = mainAction(o)}
          {@const waitMin = Math.floor(
            (nowMs - new Date(o.createdAt).getTime()) / 60_000,
          )}
          {@const waitClass = waitMin >= waitingWarnMin ? "staff-wait--warn" : ""}
          {@const received = paymentReceivedVnd(o)}
          {@const showAmountSplit =
            o.needsActionReason === "wrong_amount" ||
            (o.needsActionReason === "duplicate" && received != null)}
          {@const needsCashShift = action === "confirmCash" && !hasOpenShift}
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
            {#if needsCashShift}
              <p class="staff-no-shift-msg" data-testid="no-shift-msg">{copy.noOpenShiftCash}</p>
            {:else if action}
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
        {:else}
          {@const a = item.addon}
          {@const waitMin = Math.floor(
            (nowMs - new Date(a.createdAt).getTime()) / 60_000,
          )}
          {@const waitClass = waitMin >= addonWaitingWarnMin ? "staff-wait--warn" : ""}
          <div
            class="roomio-card staff-card p-4"
            data-testid={`needs-addon-${a.id}`}
          >
            <div class="font-medium text-base">{addonCardHeadline(a)}</div>
            <div class="text-sm mt-1 tabular">{clockTime(a.createdAt)}</div>
            <div class="text-sm mt-1 tabular {waitClass}">
              {waitedFor(a.createdAt, nowMs)}
            </div>
            {#if !hasOpenShift}
              <p class="staff-no-shift-msg">{copy.noOpenShiftCash}</p>
            {:else}
              <div class="flex gap-2 mt-3">
                <button
                  type="button"
                  class="roomio-button flex-1"
                  onclick={() => onAddonAction(a, "confirm")}
                >
                  {copy.actionAddonConfirm}
                </button>
                <button
                  type="button"
                  class="roomio-button-white flex-1"
                  onclick={() => onAddonAction(a, "cancel")}
                >
                  {copy.actionAddonCancel}
                </button>
              </div>
            {/if}
          </div>
        {/if}
      {/each}
    {/if}
  </div>
</section>