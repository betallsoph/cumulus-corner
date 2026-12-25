<script lang="ts">
  import { copy } from "../copy.ts";
  import { clockTime, money } from "../format.ts";
  import {
    filterOrders,
    statusLabel,
    todaySort,
    type StatusFilter,
  } from "../orders.ts";
  import { addonItemsDescription, addonStatusLabel, addonTodayRows } from "../addons.ts";
  import type { AddonOrder, Catalog, StaffOrder } from "../api/types.ts";
  import StatusLabel from "./StatusLabel.svelte";

  const FILTERS: StatusFilter[] = [
    "all",
    "awaiting_payment",
    "paid",
    "paid_late",
    "duplicate",
    "wrong_amount",
    "awaiting_cash",
    "expired",
    "cancelled",
  ];

  interface Props {
    orders: StaffOrder[];
    addons: AddonOrder[];
    catalog: Catalog | null;
    statusFilter: StatusFilter;
    search: string;
    selectedId: string | null;
    onFilter: (f: StatusFilter) => void;
    onSearch: (q: string) => void;
    onSelect: (id: string) => void;
    searchRef?: HTMLInputElement | null;
  }

  let {
    orders,
    addons,
    catalog,
    statusFilter,
    search,
    selectedId,
    onFilter,
    onSearch,
    onSelect,
    searchRef = $bindable(null),
  }: Props = $props();

  function filterLabel(f: StatusFilter): string {
    if (f === "all") return copy.filterAll;
    return statusLabel(f);
  }

  function packageName(packageId: string): string {
    return catalog?.packages.find((p) => p.id === packageId)?.name.vi ?? packageId;
  }

  const counts = $derived.by(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      c[o.status] = (c[o.status] ?? 0) + 1;
    }
    return c;
  });

  const rows = $derived(todaySort(filterOrders(orders, statusFilter, search)));
  const addonRows = $derived(addonTodayRows(addons));
</script>

<section class="staff-column" data-testid="orders-column">
  <h2 class="staff-column__title">{copy.columnToday}</h2>
  <input
    bind:this={searchRef}
    type="search"
    class="staff-search roomio-input"
    placeholder={copy.searchPlaceholder}
    value={search}
    oninput={(e) => onSearch(e.currentTarget.value)}
    data-testid="order-search"
  />
  <div class="staff-filters" data-testid="status-filters">
    {#each FILTERS as f (f)}
      <button
        type="button"
        class={statusFilter === f
          ? "roomio-button text-base px-3 py-1.5"
          : "roomio-button-white text-base px-3 py-1.5"}
        onclick={() => onFilter(f)}
      >
        {filterLabel(f)} ({counts[f === "all" ? "all" : f] ?? 0})
      </button>
    {/each}
  </div>
  <div class="staff-column__scroll">
    <table class="staff-table">
      <thead>
        <tr>
          <th>{copy.tableTime}</th>
          <th>{copy.tableCode}</th>
          <th>{copy.tableStatus}</th>
          <th>{copy.tablePackage}</th>
          <th>{copy.tableAmount}</th>
          <th>{copy.tablePayment}</th>
          <th>{copy.tableQueue}</th>
          <th>{copy.tableZalo}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as o (o.id)}
          <tr
            data-selected={selectedId === o.id ? "true" : "false"}
            data-testid={`order-row-${o.code}`}
            onclick={() => onSelect(o.id)}
            style="cursor: pointer"
          >
            <td class="tabular">{clockTime(o.createdAt)}</td>
            <td class="font-medium">{o.code}</td>
            <td>
              <StatusLabel status={o.status} />
            </td>
            <td>
              {packageName(o.packageId)} · {o.people}
            </td>
            <td>
              {money(o.amountVnd)}
              {#if o.discountVnd}
                <div class="text-sm">{copy.discounted(money(o.discountVnd))}</div>
              {/if}
            </td>
            <td>{copy.paymentMethod[o.method]}</td>
            <td>{o.ticket?.queueNumber ?? "—"}</td>
            <td>
              {o.zaloPhone ?? "—"}
              {#if o.zalo === "failed"}
                <div class="staff-zalo-fail">{copy.zaloFailed}</div>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <div class="staff-addon-section" data-testid="addon-orders-section">
      <h3 class="staff-column__title">{copy.columnAddons}</h3>
      <table class="staff-table">
        <thead>
          <tr>
            <th>{copy.tableTime}</th>
            <th>{copy.tableCode}</th>
            <th>{copy.tableBooth}</th>
            <th>{copy.tableItems}</th>
            <th>{copy.tableStatus}</th>
            <th>{copy.tableAmount}</th>
            <th>{copy.tablePayment}</th>
          </tr>
        </thead>
        <tbody>
          {#each addonRows as a (a.id)}
            <tr data-testid={`addon-row-${a.id}`}>
              <td class="tabular">{clockTime(a.createdAt)}</td>
              <td class="font-medium">{a.code ?? "—"}</td>
              <td>{a.boothNumber}</td>
              <td data-testid="addon-row-items">{addonItemsDescription(a)}</td>
              <td>{addonStatusLabel(a.status)}</td>
              <td>{money(a.totalVnd)}</td>
              <td>
                {a.paymentMethod === "cash"
                  ? copy.paymentMethod.cash
                  : copy.paymentMethod.qr}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</section>