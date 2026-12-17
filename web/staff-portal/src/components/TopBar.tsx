import { copy } from "../copy.ts";
import { clockTimeSeconds } from "../format.ts";
import { now } from "../clock.ts";
import type { StaffStatus } from "../api/types.ts";
import { useEffect, useState } from "react";

export function TopBar({
  status,
  connected,
  lastUpdateIso,
  onManual,
}: {
  status: StaffStatus | null;
  connected: boolean;
  lastUpdateIso: string | null;
  onManual: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const shop = status
    ? copy.shopLabel(status.shop.name, status.shop.code)
    : "—";
  const bank = status?.paymentOnline ? copy.bankNormal : copy.bankOff;
  const queue =
    status?.queue != null
      ? copy.queue(status.queue.groupsWaiting, status.queue.estimatedMinutes)
      : copy.queueUnknown;
  const clock = clockTimeSeconds(now().toISOString());
  const conn = connected
    ? copy.connectionLive
    : copy.connectionDown(lastUpdateIso ? clockTimeSeconds(lastUpdateIso) : "—");

  return (
    <header className="staff-topbar" data-testid="staff-top-bar">
      <div className="staff-topbar__shop">{shop}</div>
      <div className={status?.paymentOnline === false ? "staff-topbar__bank--off" : ""}>{bank}</div>
      <div data-testid="topbar-queue">{queue}</div>
      <div className="tabular font-medium" data-testid="topbar-clock">
        {clock}
      </div>
      <div
        className={connected ? "" : "staff-topbar__conn--off"}
        data-testid="topbar-connection"
      >
        {conn}
      </div>
      <button
        type="button"
        className="roomio-button"
        style={{ marginLeft: "auto" }}
        data-testid="manual-ticket-btn"
        onClick={onManual}
      >
        {copy.manualTicket}
      </button>
    </header>
  );
}