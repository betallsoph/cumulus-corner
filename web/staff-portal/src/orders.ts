import { copy } from "./copy.ts";
import type { HistoryAction, OrderStatus, Screen, StaffOrder } from "./api/types.ts";

export type StaffAction =
  | "confirmCash"
  | "issueTicket"
  | "resolve"
  | "cancel"
  | "revealPin"
  | "reopenTicket"
  | "showQr";

export type StatusFilter = OrderStatus | "all";

export type StatusGroup = "needs" | "done" | "ended" | "error";

export function statusLabel(status: OrderStatus): string {
  return copy.status[status];
}

export function statusGroup(status: OrderStatus): StatusGroup {
  if (
    status === "awaiting_cash" ||
    status === "paid_late" ||
    status === "wrong_amount" ||
    status === "awaiting_payment"
  ) {
    return "needs";
  }
  if (status === "duplicate") return "error";
  if (status === "paid") return "done";
  return "ended";
}

function hasTicket(order: StaffOrder): boolean {
  return order.ticket != null;
}

/** A used code no longer opens a booth: there is nothing left to show, only a new code to give. */
function ticketUsed(order: StaffOrder): boolean {
  return order.ticket?.usedAt != null;
}

export function mainAction(order: StaffOrder): StaffAction | null {
  if (!order.needsAction) return null;
  if (order.needsActionReason === "awaiting_cash") return "confirmCash";
  if (order.needsActionReason === "late_no_ticket") return "issueTicket";
  if (order.needsActionReason === "wrong_amount") {
    return order.ticket ? "resolve" : "issueTicket";
  }
  if (order.needsActionReason === "duplicate") return "resolve";
  return null;
}

export function validActions(order: StaffOrder): StaffAction[] {
  const actions: StaffAction[] = [];
  const { status } = order;
  const ticketed = hasTicket(order);

  switch (status) {
    case "awaiting_payment":
      if (order.bank) actions.push("showQr");
      actions.push("cancel");
      break;
    case "awaiting_cash":
      actions.push("confirmCash", "cancel");
      break;
    case "paid":
      if (ticketed) actions.push("revealPin");
      break;
    case "paid_late":
      if (!ticketed) actions.push("issueTicket", "cancel");
      else actions.push("revealPin");
      break;
    case "duplicate":
      if (order.needsAction) actions.push("resolve");
      if (ticketed) actions.push("revealPin");
      break;
    case "wrong_amount":
      if (!ticketed) actions.push("issueTicket", "cancel");
      else {
        if (order.needsAction) actions.push("resolve");
        actions.push("revealPin");
      }
      break;
    default:
      break;
  }
  return ticketUsed(order) ? actions.map((a) => (a === "revealPin" ? "reopenTicket" : a)) : actions;
}

export function actionNeedsNote(action: StaffAction, order: StaffOrder): boolean {
  if (action === "issueTicket") return true;
  if (action === "resolve") return true;
  if (action === "cancel") return true;
  if (action === "reopenTicket") return true;
  void order;
  return false;
}

export function needsActionSort(orders: StaffOrder[]): StaffOrder[] {
  return [...orders]
    .filter((o) => o.needsAction)
    .sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
}

export function todaySort(orders: StaffOrder[]): StaffOrder[] {
  return [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function filterOrders(
  orders: StaffOrder[],
  status: StatusFilter,
  query: string,
): StaffOrder[] {
  const q = query.replace(/\s+/g, "").toLowerCase();
  return orders.filter((o) => {
    if (status !== "all" && o.status !== status) return false;
    if (!q) return true;
    return o.code.replace(/\s+/g, "").toLowerCase().includes(q);
  });
}

export function reasonText(order: StaffOrder): string {
  if (order.needsActionReason === "awaiting_cash") return copy.reason.awaiting_cash;
  if (order.needsActionReason === "late_no_ticket") return copy.reason.late_no_ticket;
  if (order.needsActionReason === "wrong_amount") return copy.reason.wrong_amount;
  if (order.needsActionReason === "duplicate") return copy.reason.duplicate;
  return copy.status[order.status];
}

export function screenLabel(screen: Screen): string {
  return copy.screen[screen];
}

export function historyActionLabel(action: HistoryAction): string {
  return copy.historyAction[action];
}