<script lang="ts">
  import { onMount } from "svelte";
  import { copy } from "../copy.ts";
  import { addonCardHeadline, addonQr, addonUnpaid, isReshoot } from "../addons.ts";
  import { clockTime, money, paymentReceivedVnd, waitedFor } from "../format.ts";
  import { mainAction, needsActionSort, reasonText } from "../orders.ts";
  import type {
    AddonOrder,
    BoothLock,
    Catalog,
    StaffOrder,
    UnmatchedPayment,
  } from "../api/types.ts";
  import { addonWaitingWarnMin, waitingWarnMin } from "../config.ts";
  import { now } from "../clock.ts";
  import type { PrinterStatus, PrintJob } from "../api/print.ts";
  import { stuckJobs } from "../print.ts";
  import PrintJobCard from "./PrintJobCard.svelte";
  import { activeBoothLocks, unmatchedOpen, unmatchedReasonText } from "../unmatched.ts";

  type NeedsItem = { id: string; since: string } & (
    | { kind: "order"; order: StaffOrder }
    | { kind: "addon"; addon: AddonOrder }
    | { kind: "payment"; payment: UnmatchedPayment }
  );

  interface Props {
    orders: StaffOrder[];
    addons: AddonOrder[];
    unmatchedPayments: UnmatchedPayment[];
    boothLocks: BoothLock[];
    printJobs: PrintJob[];
    printers: PrinterStatus[];
    catalog: Catalog | null;
    selectedId: string | null;
    hasOpenShift: boolean;
    onSelect: (id: string) => void;
    onMainAction: (
      order: StaffOrder,
      action: NonNullable<ReturnType<typeof mainAction>>,
    ) => void;
    onAddonAction: (addon: AddonOrder, action: "confirm" | "showQr" | "cancel") => void;
    onPayment: (payment: UnmatchedPayment) => void;
    onPrintRetry: (job: PrintJob) => Promise<PrintJob>;
    onReprint: (job: PrintJob) => void;
    onPrintCancel: (job: PrintJob) => void;
  }

  let {
    orders,
    addons,
    unmatchedPayments,
    boothLocks,
    printJobs,
    printers,
    catalog,
    selectedId,
    hasOpenShift,
    onSelect,
    onMainAction,
    onAddonAction,
    onPayment,
    onPrintRetry,
    onReprint,
    onPrintCancel,
  }: Props = $props();

  const orderList = $derived(needsActionSort(orders));
  const addonList = $derived(addonUnpaid(addons));
  // Waiting times and booth locks change with the clock alone, without any event.
  let nowMs = $state(now().getTime());
  onMount(() => {
    const t = setInterval(() => {
      nowMs = now().getTime();
    }, 1000);
    return () => clearInterval(t);
  });

  const paymentList = $derived(unmatchedOpen(unmatchedPayments));
  const stuck = $derived(stuckJobs(printJobs));
  const locks = $derived(activeBoothLocks(boothLocks, nowMs));

  const list = $derived.by((): NeedsItem[] => {
    const items: NeedsItem[] = [
      ...orderList.map((order) => ({
        kind: "order" as const,
        id: order.id,
        since: order.createdAt,
        order,
      })),
      ...addonList.map((addon) => ({
        kind: "addon" as const,
        id: addon.id,
        since: addon.createdAt,
        addon,
      })),
      ...paymentList.map((payment) => ({
        kind: "payment" as const,
        id: payment.id,
        since: payment.at,
        payment,
      })),
    ];
    return items.sort((a, b) => new Date(a.since).getTime() - new Date(b.since).getTime());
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
    {#each locks as lock (lock.boothNumber)}
      <div class="roomio-card staff-card p-4" data-testid={`booth-lock-${lock.boothNumber}`}>
        <div class="font-medium text-base">{copy.boothLockTitle(lock.boothNumber)}</div>
        <div class="text-sm mt-1">{copy.boothLockDetail(clockTime(lock.lockedUntil))}</div>
      </div>
    {/each}
    <!-- Above the orders: a stopped printer keeps every booth waiting, not one customer. -->
    {#each stuck as job (job.id)}
      <PrintJobCard
        {job}
        {printers}
        {nowMs}
        onRetry={onPrintRetry}
        {onReprint}
        onCancel={onPrintCancel}
      />
    {/each}
    {#if list.length === 0 && locks.length === 0 && stuck.length === 0}
      <p>{copy.needsActionEmpty}</p>
    {:else}
      {#each list as item (item.id)}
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
            {#if o.discountVnd}
              <div class="text-sm mt-1">{copy.discounted(money(o.discountVnd))}</div>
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
        {:else if item.kind === "payment"}
          {@const p = item.payment}
          {@const waitMin = Math.floor((nowMs - new Date(p.at).getTime()) / 60_000)}
          {@const waitClass = waitMin >= waitingWarnMin ? "staff-wait--warn" : ""}
          <div class="roomio-card staff-card p-4" data-testid={`needs-payment-${p.id}`}>
            <div class="font-medium text-base">{copy.unmatchedTitle}</div>
            <div class="font-medium mt-1">{money(p.amountVnd)}</div>
            <div class="text-sm mt-1">{unmatchedReasonText(p)}</div>
            <div class="text-sm mt-1 break-words">
              {p.note ? copy.unmatchedNote(p.note) : copy.unmatchedNoteEmpty}
            </div>
            <div class="text-sm mt-1 tabular">{clockTime(p.at)}</div>
            <div class="text-sm mt-1 tabular {waitClass}">{waitedFor(p.at, nowMs)}</div>
            <button
              type="button"
              class="roomio-button mt-3 w-full"
              onclick={() => onPayment(p)}
            >
              {copy.unmatchedAction}
            </button>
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
            {#if addonQr(a)}
              <div class="text-sm mt-1">{copy.addonCardQr}</div>
            {/if}
            {#if isReshoot(a)}
              <div class="text-sm mt-1">{copy.reshootHint(a.boothNumber)}</div>
            {/if}
            <div class="text-sm mt-1 tabular">{clockTime(a.createdAt)}</div>
            <div class="text-sm mt-1 tabular {waitClass}">
              {waitedFor(a.createdAt, nowMs)}
            </div>
            {#if hasOpenShift}
              <button
                type="button"
                class="roomio-button mt-3 w-full"
                onclick={() => onAddonAction(a, "confirm")}
              >
                {copy.actionAddonConfirm}
              </button>
            {:else}
              <p class="staff-no-shift-msg">{copy.noOpenShiftCash}</p>
            {/if}
            <div class="flex gap-2 mt-2">
              <button
                type="button"
                class="roomio-button-white flex-1"
                onclick={() => onAddonAction(a, "showQr")}
              >
                {copy.actionAddonQr}
              </button>
              <button
                type="button"
                class="roomio-button-white flex-1"
                onclick={() => onAddonAction(a, "cancel")}
              >
                {copy.actionAddonCancel}
              </button>
            </div>
          </div>
        {/if}
      {/each}
    {/if}
  </div>
</section>