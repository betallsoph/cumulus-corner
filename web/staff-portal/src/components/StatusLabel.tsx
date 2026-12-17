import { statusGroup, statusLabel } from "../orders.ts";
import type { OrderStatus } from "../api/types.ts";

const groupClass = {
  needs: "staff-label--needs",
  done: "staff-label--done",
  ended: "staff-label--ended",
  error: "staff-label--error",
} as const;

export function StatusLabel({ status }: { status: OrderStatus }) {
  const group = statusGroup(status);
  return (
    <span className={`roomio-label ${groupClass[group]}`}>{statusLabel(status)}</span>
  );
}