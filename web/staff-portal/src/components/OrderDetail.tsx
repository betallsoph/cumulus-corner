import { copy } from "../copy.ts";
import { clockTime, money } from "../format.ts";
import { validActions, type StaffAction } from "../orders.ts";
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
        <dt>Mã</dt>
        <dd>{order.code}</dd>
        <dt>Trạng thái</dt>
        <dd>
          <StatusLabel status={order.status} />
        </dd>
        <dt>Gói</dt>
        <dd>
          {packageName(catalog, order.packageId)} · {order.people} người
        </dd>
        <dt>Số tiền</dt>
        <dd>{money(order.amountVnd)}</dd>
        <dt>Thanh toán</dt>
        <dd>{copy.paymentMethod[order.method]}</dd>
        <dt>Nguồn</dt>
        <dd>{copy.source[order.source]}</dd>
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
              {clockTime(h.at)} · {h.action}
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