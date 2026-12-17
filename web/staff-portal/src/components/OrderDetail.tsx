import { copy } from "../copy.ts";
import { clockTime, money } from "../format.ts";
import { historyActionLabel, validActions, type StaffAction } from "../orders.ts";
import type { Catalog, StaffOrder } from "../api/types.ts";
import { StatusLabel } from "./StatusLabel.tsx";

const actionLabel: Record<StaffAction, string> = {
  confirmCash: copy.action.confirmCash,
  issueTicket: copy.action.issueTicket,
  resolve: copy.action.resolve,
  cancel: copy.action.cancel,
  revealPin: copy.action.revealPin,
};

function packageName(catalog: Catalog | null, packageId: string): string {
  return catalog?.packages.find((p) => p.id === packageId)?.name.vi ?? packageId;
}

function zaloDeliveryLabel(order: StaffOrder): string {
  if (order.zalo === "failed") return copy.zaloDelivery.failed;
  if (order.zalo === "sent") return copy.zaloDelivery.sent;
  return copy.zaloDelivery.none;
}

export function OrderDetail({
  order,
  catalog,
  onAction,
}: {
  order: StaffOrder | null;
  catalog: Catalog | null;
  onAction: (order: StaffOrder, action: StaffAction) => void;
}) {
  if (!order) return null;

  const actions = validActions(order);

  return (
    <div className="roomio-card staff-detail" data-testid="order-detail">
      <h3 className="font-medium text-lg">{copy.detailTitle}</h3>
      <dl className="grid grid-cols-2 gap-2 text-sm mt-2">
        <dt>{copy.detailCode}</dt>
        <dd>{order.code}</dd>
        <dt>{copy.detailStatus}</dt>
        <dd>
          <StatusLabel status={order.status} />
        </dd>
        <dt>{copy.detailPackage}</dt>
        <dd>
          {packageName(catalog, order.packageId)} · {order.people} {copy.peopleUnit}
        </dd>
        <dt>{copy.detailAmount}</dt>
        <dd>{money(order.amountVnd)}</dd>
        <dt>{copy.detailCreated}</dt>
        <dd>{clockTime(order.createdAt)}</dd>
        <dt>{copy.detailExpires}</dt>
        <dd>{clockTime(order.expiresAt)}</dd>
        <dt>{copy.detailQueue}</dt>
        <dd>{order.ticket?.queueNumber ?? "—"}</dd>
        <dt>{copy.detailPayment}</dt>
        <dd>{copy.paymentMethod[order.method]}</dd>
        <dt>{copy.detailSource}</dt>
        <dd>{copy.source[order.source]}</dd>
        <dt>{copy.detailZaloPhone}</dt>
        <dd>{order.zaloPhone ?? "—"}</dd>
        <dt>{copy.detailZaloDelivery}</dt>
        <dd>{zaloDeliveryLabel(order)}</dd>
      </dl>
      {order.payments.length > 0 && (
        <div className="mt-3">
          <div className="font-medium">{copy.detailPayments}</div>
          <ul className="text-sm mt-1">
            {order.payments.map((p) => (
              <li key={p.ref}>
                {money(p.amountVnd)} · {clockTime(p.at)} · {p.ref}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-3">
        <div className="font-medium">{copy.detailHistory}</div>
        <ul className="text-sm mt-1 max-h-40 overflow-auto">
          {order.history.map((h, i) => (
            <li key={i}>
              {clockTime(h.at)} · {historyActionLabel(h.action)}
              {h.note ? ` · ${h.note}` : ""}
            </li>
          ))}
        </ul>
      </div>
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((a) => (
            <button
              key={a}
              type="button"
              className="roomio-button-white"
              onClick={() => onAction(order, a)}
            >
              {actionLabel[a]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}