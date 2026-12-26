<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import { historyActionLabel, validActions, type StaffAction } from "../orders.ts";
  import type { Catalog, StaffOrder } from "../api/types.ts";
  import StatusLabel from "./StatusLabel.svelte";

  const actionLabel: Record<StaffAction, string> = {
    confirmCash: copy.action.confirmCash,
    issueTicket: copy.action.issueTicket,
    resolve: copy.action.resolve,
    cancel: copy.action.cancel,
    revealPin: copy.action.revealPin,
    reopenTicket: copy.action.reopenTicket,
    showQr: copy.action.showQr,
  };

  interface Props {
    order: StaffOrder | null;
    catalog: Catalog | null;
    hasOpenShift: boolean;
    onAction: (order: StaffOrder, action: StaffAction) => void;
  }

  let { order, catalog, hasOpenShift, onAction }: Props = $props();

  function packageName(packageId: string): string {
    return catalog?.packages.find((p) => p.id === packageId)?.name.vi ?? packageId;
  }

  function zaloDeliveryLabel(o: StaffOrder): string {
    if (o.zalo === "failed") return copy.zaloDelivery.failed;
    if (o.zalo === "sent") return copy.zaloDelivery.sent;
    return copy.zaloDelivery.none;
  }

  const actions = $derived(order ? validActions(order) : []);
</script>

{#if order}
  <div class="roomio-card staff-detail" data-testid="order-detail">
    <div class="flex flex-wrap items-center gap-2">
      <h3 class="font-medium text-lg mr-auto">{copy.detailTitle}</h3>
      {#each actions as a (a)}
        {#if a === "confirmCash" && !hasOpenShift}
          <p class="staff-no-shift-msg">{copy.noOpenShiftCash}</p>
        {:else if a === "reopenTicket" && !hasOpenShift}
          <p class="staff-no-shift-msg">{copy.reopenTicketErrors.no_open_shift}</p>
        {:else}
          <button type="button" class="roomio-button-white" onclick={() => onAction(order, a)}>
            {actionLabel[a]}
          </button>
        {/if}
      {/each}
    </div>
    <dl class="grid grid-cols-2 gap-2 text-sm mt-2">
      <dt>{copy.detailCode}</dt>
      <dd>{order.code}</dd>
      <dt>{copy.detailStatus}</dt>
      <dd>
        <StatusLabel status={order.status} />
      </dd>
      <dt>{copy.detailPackage}</dt>
      <dd>
        {packageName(order.packageId)} · {order.people} {copy.peopleUnit}
      </dd>
      <dt>{copy.detailAmount}</dt>
      <dd data-testid="detail-amount">
        {money(order.amountVnd)}
        {#if order.discountVnd}
          <div>{copy.discounted(money(order.discountVnd))}</div>
        {/if}
      </dd>
      <dt>{copy.detailCreated}</dt>
      <dd>{clockTime(order.createdAt)}</dd>
      <dt>{copy.detailExpires}</dt>
      <dd>{clockTime(order.expiresAt)}</dd>
      <dt>{copy.detailQueue}</dt>
      <dd>{order.ticket?.queueNumber ?? "—"}</dd>
      {#if order.ticket}
        <dt>{copy.detailBooth}</dt>
        <dd data-testid="detail-booth">
          {order.ticket.usedAt && order.ticket.usedByBooth
            ? copy.detailBoothUsed(order.ticket.usedByBooth, clockTime(order.ticket.usedAt))
            : copy.detailBoothNotYet}
        </dd>
      {/if}
      <dt>{copy.detailPayment}</dt>
      <dd>{copy.paymentMethod[order.method]}</dd>
      <dt>{copy.detailSource}</dt>
      <dd>{copy.source[order.source]}</dd>
      <dt>{copy.detailZaloPhone}</dt>
      <dd>{order.zaloPhone ?? "—"}</dd>
      <dt>{copy.detailZaloDelivery}</dt>
      <dd>{zaloDeliveryLabel(order)}</dd>
    </dl>
    {#if order.payments.length > 0}
      <div class="mt-3">
        <div class="font-medium">{copy.detailPayments}</div>
        <ul class="text-sm mt-1">
          {#each order.payments as p (p.ref)}
            <li>{money(p.amountVnd)} · {clockTime(p.at)} · {p.ref}</li>
          {/each}
        </ul>
      </div>
    {/if}
    <div class="mt-3">
      <div class="font-medium">{copy.detailHistory}</div>
      <ul class="text-sm mt-1 max-h-40 overflow-auto">
        {#each order.history as h, i (i)}
          <li>
            {clockTime(h.at)} · {historyActionLabel(h.action)}
            {h.action === "ticket_reopened" && h.by ? ` · ${h.by}` : ""}
            {h.note ? ` · ${h.note}` : ""}
          </li>
        {/each}
      </ul>
    </div>
  </div>
{/if}