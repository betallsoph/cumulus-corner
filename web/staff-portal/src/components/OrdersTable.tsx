import { useMemo, type RefObject } from "react";
import { copy } from "../copy.ts";
import { clockTime, money } from "../format.ts";
import {
  filterOrders,
  statusLabel,
  todaySort,
  type StatusFilter,
} from "../orders.ts";
import type { StaffOrder } from "../api/types.ts";
import type { Catalog } from "../api/types.ts";
import { StatusLabel } from "./StatusLabel.tsx";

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

function filterLabel(f: StatusFilter): string {
  if (f === "all") return copy.filterAll;
  return statusLabel(f);
}

function packageName(catalog: Catalog | null, packageId: string): string {
  return catalog?.packages.find((p) => p.id === packageId)?.name.vi ?? packageId;
}

export function OrdersTable({
  orders,
  catalog,
  statusFilter,
  search,
  selectedId,
  onFilter,
  onSearch,
  onSelect,
  searchRef,
}: {
  orders: StaffOrder[];
  catalog: Catalog | null;
  statusFilter: StatusFilter;
  search: string;
  selectedId: string | null;
  onFilter: (f: StatusFilter) => void;
  onSearch: (q: string) => void;
  onSelect: (id: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      c[o.status] = (c[o.status] ?? 0) + 1;
    }
    return c;
  }, [orders]);

  const rows = useMemo(
    () => todaySort(filterOrders(orders, statusFilter, search)),
    [orders, statusFilter, search],
  );

  return (
    <section className="staff-column" data-testid="orders-column">
      <h2 className="staff-column__title">{copy.columnToday}</h2>
      <input
        ref={searchRef}
        type="search"
        className="staff-search roomio-input"
        placeholder={copy.searchPlaceholder}
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        data-testid="order-search"
      />
      <div className="staff-filters" data-testid="status-filters">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={
              statusFilter === f
                ? "roomio-button text-base px-3 py-1.5"
                : "roomio-button-white text-base px-3 py-1.5"
            }
            onClick={() => onFilter(f)}
          >
            {filterLabel(f)} ({counts[f === "all" ? "all" : f] ?? 0})
          </button>
        ))}
      </div>
      <div className="staff-column__scroll">
        <table className="staff-table">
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
            {rows.map((o) => (
              <tr
                key={o.id}
                data-selected={selectedId === o.id ? "true" : "false"}
                data-testid={`order-row-${o.code}`}
                onClick={() => onSelect(o.id)}
                style={{ cursor: "pointer" }}
              >
                <td className="tabular">{clockTime(o.createdAt)}</td>
                <td className="font-medium">{o.code}</td>
                <td>
                  <StatusLabel status={o.status} />
                </td>
                <td>
                  {packageName(catalog, o.packageId)} · {o.people}
                </td>
                <td>{money(o.amountVnd)}</td>
                <td>{copy.paymentMethod[o.method]}</td>
                <td>{o.ticket?.queueNumber ?? "—"}</td>
                <td>
                  {o.zaloPhone ?? "—"}
                  {o.zalo === "failed" && (
                    <div className="staff-zalo-fail">{copy.zaloFailed}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}