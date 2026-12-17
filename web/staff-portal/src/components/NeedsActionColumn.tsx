import { copy } from "../copy.ts";
import { clockTime, money, paymentReceivedVnd, waitedFor } from "../format.ts";
import { mainAction, needsActionSort, reasonText } from "../orders.ts";
import type { StaffOrder } from "../api/types.ts";
import { waitingWarnMin } from "../config.ts";
import { now } from "../clock.ts";
import type { Catalog } from "../api/types.ts";

function packageName(catalog: Catalog | null, packageId: string): string {
  const p = catalog?.packages.find((x) => x.id === packageId);
  return p?.name.vi ?? packageId;
}

export function NeedsActionColumn({
  orders,
  catalog,
  selectedId,
  onSelect,
  onMainAction,
}: {
  orders: StaffOrder[];
  catalog: Catalog | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMainAction: (order: StaffOrder, action: NonNullable<ReturnType<typeof mainAction>>) => void;
}) {
  const list = needsActionSort(orders);
  const nowMs = now().getTime();

  return (
    <section className="staff-column" data-testid="needs-action-column">
      <h2 className="staff-column__title">{copy.columnNeedsAction}</h2>
      <div className="staff-column__scroll">
        {list.length === 0 ? (
          <p>{copy.needsActionEmpty}</p>
        ) : (
          list.map((o) => {
            const action = mainAction(o);
            const waitMin = Math.floor(
              (nowMs - new Date(o.createdAt).getTime()) / 60_000,
            );
            const waitClass = waitMin >= waitingWarnMin ? "staff-wait--warn" : "";
            const received = paymentReceivedVnd(o);
            const showAmountSplit =
              o.needsActionReason === "wrong_amount" ||
              (o.needsActionReason === "duplicate" && received != null);
            return (
              <div
                key={o.id}
                className={`roomio-card staff-card p-4 ${selectedId === o.id ? "staff-card--selected" : ""}`}
                data-testid={`needs-card-${o.code}`}
                onClick={() => onSelect(o.id)}
              >
                <div className="staff-card__code">{o.code}</div>
                <div className="mt-1">{reasonText(o)}</div>
                <div className="text-sm mt-2">
                  {packageName(catalog, o.packageId)} · {o.people} {copy.peopleUnit}
                </div>
                {showAmountSplit && received != null ? (
                  <>
                    <div className="font-medium mt-1">
                      {copy.cardAmountReceived} {money(received)}
                    </div>
                    <div className="font-medium mt-1">
                      {copy.cardAmountPrice} {money(o.amountVnd)}
                    </div>
                  </>
                ) : (
                  <div className="font-medium mt-1">
                    {money(received != null ? received : o.amountVnd)}
                  </div>
                )}
                <div className="text-sm mt-1 tabular">{clockTime(o.createdAt)}</div>
                <div className={`text-sm mt-1 tabular ${waitClass}`}>
                  {waitedFor(o.createdAt, nowMs)}
                </div>
                {action && (
                  <button
                    type="button"
                    className="roomio-button mt-3 w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMainAction(o, action);
                    }}
                  >
                    {copy.action[
                      action === "confirmCash"
                        ? "confirmCash"
                        : action === "issueTicket"
                          ? "issueTicket"
                          : "resolve"
                    ]}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}