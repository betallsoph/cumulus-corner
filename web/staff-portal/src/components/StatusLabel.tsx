import { statusGroup, statusLabel } from "../orders.ts";
import type { OrderStatus } from "../api/types.ts";

const groupClass = {
  needs: "label-needs",
  done: "label-done",
  ended: "label-ended",
  error: "label-error",
} as const;

export function StatusLabel({ status }: { status: OrderStatus }) {
  const group = statusGroup(status);
  return (
    <span className={`roomio-label ${groupClass[group]}`}>{statusLabel(status)}</span>
  );
}