import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadStaffApi } from "./api/index.ts";
import type { DeviceStatus, Handover, StaffOrder } from "./api/types.ts";
import { ApiError } from "./api/errors.ts";
import { copy } from "./copy.ts";
import {
  actionNeedsNote,
  mainAction,
  needsActionSort,
  screenLabel,
  type StaffAction,
} from "./orders.ts";
import { attachShortcuts } from "./shortcuts.ts";
import { useBoard } from "./state/useBoard.ts";
import { ConfirmDialog } from "./components/ConfirmDialog.tsx";
import { DeviceColumn } from "./components/DeviceColumn.tsx";
import { HandoverDialog } from "./components/HandoverDialog.tsx";
import { ManualTicketDialog } from "./components/ManualTicketDialog.tsx";
import { NeedsActionColumn } from "./components/NeedsActionColumn.tsx";
import { OrderDetail } from "./components/OrderDetail.tsx";
import { OrdersTable } from "./components/OrdersTable.tsx";
import { TopBar } from "./components/TopBar.tsx";
import { MockPanel } from "./api/mock/Panel.tsx";
import { MockBanner } from "./api/mock/MockBanner.tsx";
import type { StatusFilter } from "./orders.ts";

type PendingAction = {
  order: StaffOrder;
  action: StaffAction;
};

function confirmTitle(action: StaffAction): string {
  switch (action) {
    case "confirmCash":
      return copy.confirmCashTitle;
    case "issueTicket":
      return copy.issueTicketTitle;
    case "resolve":
      return copy.resolveTitle;
    case "cancel":
      return copy.cancelConfirm;
    case "revealPin":
      return copy.revealPinTitle;
    default:
      return copy.dialogConfirm;
  }
}

export default function App() {
  const board = useBoard();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [resetDevice, setResetDevice] = useState<DeviceStatus | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [handover, setHandover] = useState<Handover | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const apiRef = useRef<Awaited<ReturnType<typeof loadStaffApi>> | null>(null);

  useEffect(() => {
    void loadStaffApi().then((a) => {
      apiRef.current = a;
    });
  }, []);

  const selectedOrder = useMemo(
    () => board.orders.find((o) => o.id === selectedId) ?? null,
    [board.orders, selectedId],
  );

  const needsIds = useMemo(
    () => needsActionSort(board.orders).map((o) => o.id),
    [board.orders],
  );

  const runAction = useCallback(
    async (order: StaffOrder, action: StaffAction, note: string | null) => {
      const api = apiRef.current;
      if (!api) throw new ApiError("network");
      if (action === "confirmCash") {
        const res = await api.confirmCash(order.id);
        setHandover(res.handover);
        await board.refreshOrder(order.id);
        return;
      }
      if (action === "issueTicket") {
        const res = await api.issueTicket(order.id, { note: note! });
        setHandover(res.handover);
        await board.refreshOrder(order.id);
        return;
      }
      if (action === "resolve") {
        await api.resolve(order.id, { note: note! });
        await board.refreshOrder(order.id);
        return;
      }
      if (action === "cancel") {
        await api.cancel(order.id, { note: note! });
        await board.refreshOrder(order.id);
        return;
      }
      if (action === "revealPin") {
        const h = await api.revealPin(order.id);
        setHandover(h);
        await board.refreshOrder(order.id);
      }
    },
    [board],
  );

  useEffect(() => {
    return attachShortcuts({
      focusSearch: () => searchRef.current?.focus(),
      openManual: () => setManualOpen(true),
      moveSelection: (delta) => {
        if (needsIds.length === 0) return;
        const cur = selectedId ?? needsIds[0]!;
        const idx = needsIds.indexOf(cur);
        const next = needsIds[(idx + delta + needsIds.length) % needsIds.length]!;
        setSelectedId(next);
      },
      activateSelection: () => {
        const o = board.orders.find((x) => x.id === selectedId);
        if (!o) return;
        const m = mainAction(o);
        if (m) setPending({ order: o, action: m });
      },
      closeDialog: () => {
        setPending(null);
        setManualOpen(false);
        setHandover(null);
        setResetDevice(null);
      },
    });
  }, [board.orders, needsIds, selectedId]);

  if (board.unauthorized) {
    return (
      <div className="staff-overlay" data-testid="staff-board-root">
        <p data-testid="unauthorized-overlay">{copy.unauthorized}</p>
      </div>
    );
  }

  if (board.loading) {
    return (
      <div className="staff-shell" data-testid="staff-board-root">
        {copy.pageTitle}
      </div>
    );
  }

  return (
    <div className="staff-shell" data-testid="staff-board-root">
      {board.mock && <MockBanner />}
      <TopBar
        status={board.status}
        connected={board.connected}
        lastUpdateIso={board.lastUpdateAt?.toISOString() ?? null}
        onManual={() => setManualOpen(true)}
      />
      <div className="staff-columns">
        <NeedsActionColumn
          orders={board.orders}
          catalog={board.catalog}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMainAction={(order, action) => setPending({ order, action })}
        />
        <div className="staff-column">
          <OrdersTable
            orders={board.orders}
            catalog={board.catalog}
            statusFilter={statusFilter}
            search={search}
            selectedId={selectedId}
            onFilter={setStatusFilter}
            onSearch={setSearch}
            onSelect={setSelectedId}
            searchRef={searchRef}
          />
          <OrderDetail
            order={selectedOrder}
            catalog={board.catalog}
            onAction={(order, action) => setPending({ order, action })}
          />
        </div>
        <DeviceColumn
          devices={board.devices}
          onReset={(d) => setResetDevice(d)}
        />
      </div>

      <ConfirmDialog
        key={pending ? `${pending.order.id}:${pending.action}` : "action-none"}
        open={pending != null}
        title={pending ? confirmTitle(pending.action) : ""}
        needsNote={pending ? actionNeedsNote(pending.action, pending.order) : false}
        onConfirm={async (note) => {
          if (!pending) return;
          try {
            await runAction(pending.order, pending.action, note);
            setPending(null);
          } catch (e) {
            if (e instanceof ApiError && e.kind === "conflict") {
              await board.refreshOrder(pending.order.id);
            }
            if (e instanceof ApiError && e.kind === "notFound") {
              await board.refreshAll();
            }
            throw e;
          }
        }}
        onClose={() => setPending(null)}
      />

      <ConfirmDialog
        key={resetDevice ? `reset:${resetDevice.id}` : "reset-none"}
        open={resetDevice != null}
        title={
          resetDevice
            ? copy.resetConfirm(
                resetDevice.name,
                resetDevice.screen ? screenLabel(resetDevice.screen) : copy.screenUnknown,
                resetDevice.orderCode,
              )
            : ""
        }
        needsNote={false}
        onConfirm={async () => {
          const api = apiRef.current;
          if (api && resetDevice) await api.resetDevice(resetDevice.id);
          setResetDevice(null);
          await board.refreshAll();
        }}
        onClose={() => setResetDevice(null)}
      />

      <ManualTicketDialog
        open={manualOpen}
        catalog={board.catalog}
        onCreate={async (packageId, people, note) => {
          const api = apiRef.current;
          if (!api) return;
          const res = await api.createManualTicket({ packageId, people, note });
          setHandover(res.handover);
          await board.refreshAll();
        }}
        onClose={() => setManualOpen(false)}
      />

      <HandoverDialog handover={handover} onClose={() => setHandover(null)} />

      {typeof location !== "undefined" &&
        new URLSearchParams(location.search).get("panel") === "1" && <MockPanel />}
    </div>
  );
}