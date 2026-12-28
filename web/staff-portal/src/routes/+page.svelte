<script lang="ts">
  import { onMount } from "svelte";
  import { isReshoot } from "../addons.ts";
  import { loadStaffApi } from "../api/index.ts";
  import type {
    AddonOrder,
    ChecklistKind,
    DeviceStatus,
    Handover,
    StaffOrder,
    UnmatchedPayment,
  } from "../api/types.ts";
  import { ApiError } from "../api/errors.ts";
  import type { PrinterStatus, PrintJob } from "../api/print.ts";
  import { copy } from "../copy.ts";
  import {
    actionNeedsNote,
    mainAction,
    needsActionSort,
    screenLabel,
    type StaffAction,
  } from "../orders.ts";
  import { printErrors } from "../print.ts";
  import { attachShortcuts } from "../shortcuts.ts";
  import { createBoard } from "../state/board.svelte.ts";
  import { createPrintBoard } from "../state/print.svelte.ts";
  import AddonQrDialog from "../components/AddonQrDialog.svelte";
  import AlertBanner from "../components/AlertBanner.svelte";
  import ChecklistBar from "../components/ChecklistBar.svelte";
  import ChecklistDialog from "../components/ChecklistDialog.svelte";
  import CloseShiftDialog from "../components/CloseShiftDialog.svelte";
  import ConfirmDialog from "../components/ConfirmDialog.svelte";
  import DeviceColumn from "../components/DeviceColumn.svelte";
  import HandoverDialog from "../components/HandoverDialog.svelte";
  import ManualTicketDialog from "../components/ManualTicketDialog.svelte";
  import NeedsActionColumn from "../components/NeedsActionColumn.svelte";
  import OpenShiftDialog from "../components/OpenShiftDialog.svelte";
  import OrderDetail from "../components/OrderDetail.svelte";
  import OrdersTable from "../components/OrdersTable.svelte";
  import PaperDialog from "../components/PaperDialog.svelte";
  import PrinterPanel from "../components/PrinterPanel.svelte";
  import PrintJobsDialog from "../components/PrintJobsDialog.svelte";
  import ReprintDialog from "../components/ReprintDialog.svelte";
  import ResolvePaymentDialog from "../components/ResolvePaymentDialog.svelte";
  import ShiftBar from "../components/ShiftBar.svelte";
  import TodaysShifts from "../components/TodaysShifts.svelte";
  import TopBar from "../components/TopBar.svelte";
  import TransferDialog from "../components/TransferDialog.svelte";
  import MockPanel from "../api/mock/Panel.svelte";
  import MockBanner from "../api/mock/MockBanner.svelte";
  import type { StatusFilter } from "../orders.ts";

  type PendingAction = {
    order: StaffOrder;
    action: StaffAction;
  };

  type PendingAddon = {
    addon: AddonOrder;
    action: "confirm" | "cancel";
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
      case "reopenTicket":
        return copy.reopenTicketTitle;
      default:
        return copy.dialogConfirm;
    }
  }

  const board = createBoard();
  const print = createPrintBoard();

  let selectedId = $state<string | null>(null);
  let statusFilter = $state<StatusFilter>("all");
  let search = $state("");
  let pending = $state<PendingAction | null>(null);
  let pendingAddon = $state<PendingAddon | null>(null);
  let pendingPayment = $state<UnmatchedPayment | null>(null);
  let resetDevice = $state<DeviceStatus | null>(null);
  let manualOpen = $state(false);
  /** The hand-sold transfer whose QR code is on screen. */
  let transferId = $state<string | null>(null);
  /** The add-on order whose QR code is on screen. */
  let addonQrId = $state<string | null>(null);
  let handover = $state<Handover | null>(null);
  let checklistOpen = $state<ChecklistKind | null>(null);
  let openShiftDlg = $state(false);
  let closeShiftDlg = $state(false);
  let paperPrinter = $state<PrinterStatus | null>(null);
  let printJobsOpen = $state(false);
  let reprintJob = $state<PrintJob | null>(null);
  let cancelPrintJob = $state<PrintJob | null>(null);
  let searchRef = $state<HTMLInputElement | null>(null);

  let apiRef: Awaited<ReturnType<typeof loadStaffApi>> | null = null;

  const selectedOrder = $derived(
    board.orders.find((o) => o.id === selectedId) ?? null,
  );

  const transferOrder = $derived(board.orders.find((o) => o.id === transferId) ?? null);

  const addonOnScreen = $derived(board.addons.find((o) => o.id === addonQrId) ?? null);

  const needsIds = $derived(needsActionSort(board.orders).map((o) => o.id));
  const hasOpenShift = $derived(board.shiftState.shift?.status === "open");

  const panelOpen =
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).get("panel") === "1";

  async function runAction(
    order: StaffOrder,
    action: StaffAction,
    note: string | null,
  ) {
    const api = apiRef;
    if (!api) throw new ApiError("network");
    if (action === "confirmCash") {
      if (!hasOpenShift) return;
      const res = await api.confirmCash(order.id);
      handover = res.handover;
      await board.refreshAll();
      return;
    }
    if (action === "issueTicket") {
      const res = await api.issueTicket(order.id, { note: note! });
      handover = res.handover;
      await board.refreshOrder(order.id);
      return;
    }
    if (action === "reopenTicket") {
      const res = await api.reopenTicket(order.id, { note: note! });
      handover = res.handover;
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
      handover = h;
      await board.refreshOrder(order.id);
    }
  }

  onMount(() => {
    const stopBoard = board.start();
    const stopPrint = print.start();
    void loadStaffApi().then((a) => {
      apiRef = a;
    });

    const stopShortcuts = attachShortcuts({
      focusSearch: () => searchRef?.focus(),
      openManual: () => {
        manualOpen = true;
      },
      moveSelection: (delta) => {
        if (needsIds.length === 0) return;
        const cur = selectedId ?? needsIds[0]!;
        const idx = needsIds.indexOf(cur);
        const next = needsIds[(idx + delta + needsIds.length) % needsIds.length]!;
        selectedId = next;
      },
      activateSelection: () => {
        const o = board.orders.find((x) => x.id === selectedId);
        if (!o) return;
        const m = mainAction(o);
        if (m === "confirmCash" && !hasOpenShift) return;
        if (m) pending = { order: o, action: m };
      },
      closeDialog: () => {
        pending = null;
        pendingAddon = null;
        pendingPayment = null;
        manualOpen = false;
        transferId = null;
        addonQrId = null;
        handover = null;
        resetDevice = null;
        checklistOpen = null;
        openShiftDlg = false;
        closeShiftDlg = false;
        paperPrinter = null;
        printJobsOpen = false;
        reprintJob = null;
        cancelPrintJob = null;
      },
    });

    return () => {
      stopBoard();
      stopPrint();
      stopShortcuts();
    };
  });
</script>

{#if board.unauthorized}
  <div class="staff-overlay" data-testid="staff-board-root">
    <p data-testid="unauthorized-overlay">{copy.unauthorized}</p>
  </div>
{:else if board.loading}
  <div class="staff-shell" data-testid="staff-board-root">
    {copy.pageTitle}
    {#if board.loadFailed}
      <p data-testid="load-failed">{copy.loadFailed}</p>
    {/if}
  </div>
{:else}
  <div class="staff-shell" data-testid="staff-board-root">
    {#if board.mock}
      <MockBanner />
    {/if}
    <AlertBanner alerts={board.alertsToday} shiftsToday={board.shiftsToday} />
    <TopBar
      status={board.status}
      connected={board.connected}
      lastUpdateIso={board.lastUpdateAt?.toISOString() ?? null}
      onManual={() => {
        manualOpen = true;
      }}
    />
    <div class="staff-scroll">
      <ShiftBar
        shift={board.shiftState.shift}
        cashCollectedVnd={board.shiftState.cashCollectedVnd}
        onOpen={() => {
          openShiftDlg = true;
        }}
        onClose={() => {
          closeShiftDlg = true;
        }}
      />
      {#if board.checklists}
        <ChecklistBar
          today={board.checklists}
          onOpen={(kind) => {
            checklistOpen = kind;
          }}
        />
      {/if}
      <div class="staff-columns">
      <NeedsActionColumn
        orders={board.orders}
        addons={board.addons}
        unmatchedPayments={board.unmatchedPayments}
        boothLocks={board.boothLocks}
        printJobs={print.jobs}
        printers={print.printers}
        catalog={board.catalog}
        {selectedId}
        {hasOpenShift}
        onSelect={(id) => {
          selectedId = id;
        }}
        onMainAction={(order, action) => {
          if (action === "confirmCash" && !hasOpenShift) return;
          pending = { order, action };
        }}
        onAddonAction={(addon, action) => {
          if (action === "confirm" && !hasOpenShift) return;
          if (action === "showQr") addonQrId = addon.id;
          else pendingAddon = { addon, action };
        }}
        onPayment={(payment) => {
          pendingPayment = payment;
        }}
        onPrintRetry={(job) => print.retry(job.id)}
        onReprint={(job) => {
          reprintJob = job;
        }}
        onPrintCancel={(job) => {
          cancelPrintJob = job;
        }}
      />
      <div class="staff-middle-stack">
        <OrdersTable
          orders={board.orders}
          addons={board.addons}
          catalog={board.catalog}
          {statusFilter}
          {search}
          {selectedId}
          onFilter={(f) => {
            statusFilter = f;
          }}
          onSearch={(q) => {
            search = q;
          }}
          onSelect={(id) => {
            selectedId = id;
          }}
          bind:searchRef
        />
        <OrderDetail
          order={selectedOrder}
          catalog={board.catalog}
          {hasOpenShift}
          onAction={(order, action) => {
            if (action === "confirmCash" && !hasOpenShift) return;
            if (action === "showQr") transferId = order.id;
            else pending = { order, action };
          }}
        />
      </div>
      <div class="staff-side-stack">
        {#if print.available}
          <PrinterPanel
            printers={print.printers}
            reachable={print.reachable}
            onPaperLoaded={(printer) => {
              paperPrinter = printer;
            }}
            onOpenJobs={() => {
              printJobsOpen = true;
              // The board may have been open since yesterday: the server knows which jobs are today's.
              void print.refresh();
            }}
          />
        {/if}
        <DeviceColumn
          devices={board.devices}
          onReset={(d) => {
            resetDevice = d;
          }}
        />
      </div>
      </div>

      <TodaysShifts shifts={board.shiftsToday} />
    </div>

    <!-- First of the dialogs, so the shift and paper dialogs it opens lie on top of it. -->
    {#key checklistOpen}
      {#if checklistOpen}
        <ChecklistDialog
          kind={checklistOpen}
          changes={[board.checklists, board.shiftState]}
          printers={print.printers}
          onOpenShift={() => {
            openShiftDlg = true;
          }}
          onCloseShift={() => {
            closeShiftDlg = true;
          }}
          onPaperLoaded={(printer) => {
            paperPrinter = printer;
          }}
          onClose={() => {
            checklistOpen = null;
          }}
        />
      {/if}
    {/key}

    {#key transferId}
      {#if transferOrder}
        <TransferDialog
          order={transferOrder}
          packageName={board.catalog?.packages.find((p) => p.id === transferOrder.packageId)?.name
            .vi ?? transferOrder.packageId}
          mock={board.mock}
          onReveal={async () => {
            const api = apiRef;
            const id = transferId;
            if (!api || !id) throw new ApiError("network");
            const shown = await api.revealPin(id);
            // Closed while the code was on its way: the order keeps its own button for it.
            if (transferId !== id) return;
            handover = shown;
            transferId = null;
            pending = null;
            void board.refreshOrder(id).catch(() => {});
          }}
          onCancelOrder={() => {
            if (transferOrder) pending = { order: transferOrder, action: "cancel" };
          }}
          onClose={() => {
            transferId = null;
          }}
        />
      {/if}
    {/key}

    {#key pending ? `${pending.order.id}:${pending.action}` : "action-none"}
      <ConfirmDialog
        open={pending != null}
        title={pending ? confirmTitle(pending.action) : ""}
        needsNote={pending ? actionNeedsNote(pending.action, pending.order) : false}
        errors={pending?.action === "reopenTicket" ? copy.reopenTicketErrors : undefined}
        onConfirm={async (note) => {
          const cur = pending;
          if (!cur) return;
          try {
            await runAction(cur.order, cur.action, note);
            pending = null;
            if (cur.action === "cancel") transferId = null;
          } catch (e) {
            if (e instanceof ApiError && e.kind === "conflict") {
              await board.refreshOrder(cur.order.id);
            }
            if (e instanceof ApiError && e.kind === "notFound") {
              await board.refreshAll();
            }
            throw e;
          }
        }}
        onClose={() => {
          pending = null;
        }}
      />
    {/key}

    {#key addonQrId}
      {#if addonOnScreen}
        <AddonQrDialog
          addon={addonOnScreen}
          mock={board.mock}
          onShow={async () => {
            const api = apiRef;
            const id = addonQrId;
            if (!api || !id) throw new ApiError("network");
            try {
              await api.showAddonQr(id);
            } catch (e) {
              // Paid or cancelled on another screen: the reload below shows which.
              if (!(e instanceof ApiError && e.kind === "conflict")) throw e;
            }
            await board.refreshAll();
          }}
          onClose={() => {
            addonQrId = null;
          }}
        />
      {/if}
    {/key}

    {#key pendingAddon ? `${pendingAddon.addon.id}:${pendingAddon.action}` : "addon-none"}
      <ConfirmDialog
        open={pendingAddon != null}
        title={pendingAddon
          ? pendingAddon.action === "confirm"
            ? copy.confirmAddonCashTitle
            : isReshoot(pendingAddon.addon)
              ? copy.cancelReshootTitle
              : copy.cancelAddonTitle
          : ""}
        needsNote={pendingAddon?.action === "cancel"}
        onConfirm={async (note) => {
          const cur = pendingAddon;
          const api = apiRef;
          if (!cur || !api) return;
          if (cur.action === "confirm") {
            await api.confirmAddonCash(cur.addon.id);
          } else {
            await api.cancelAddon(cur.addon.id, { reason: note! });
          }
          await board.refreshAll();
          pendingAddon = null;
        }}
        onClose={() => {
          pendingAddon = null;
        }}
      />
    {/key}

    {#key pendingPayment?.id ?? "payment-none"}
      <ResolvePaymentDialog
        payment={pendingPayment}
        onResolve={async (note, orderCode) => {
          const api = apiRef;
          const cur = pendingPayment;
          if (!cur || !api) throw new ApiError("network");
          try {
            const done = await api.resolvePayment(cur.id, { note, orderCode });
            await board.refreshAll();
            // Show the order the money went to: its ticket code may still have to reach the customer.
            const order = board.orders.find((o) => o.code === done.resolvedCode);
            if (order) selectedId = order.id;
          } catch (e) {
            if (e instanceof ApiError && e.kind === "conflict") await board.refreshAll();
            throw e;
          }
        }}
        onClose={() => {
          pendingPayment = null;
        }}
      />
    {/key}

    {#key resetDevice ? `reset:${resetDevice.id}` : "reset-none"}
      <ConfirmDialog
        open={resetDevice != null}
        title={resetDevice
          ? copy.resetConfirm(
              resetDevice.name,
              resetDevice.screen ? screenLabel(resetDevice.screen) : copy.screenUnknown,
              resetDevice.orderCode,
            )
          : ""}
        needsNote={false}
        onConfirm={async () => {
          const api = apiRef;
          if (api && resetDevice) await api.resetDevice(resetDevice.id);
          resetDevice = null;
          await board.refreshAll();
        }}
        onClose={() => {
          resetDevice = null;
        }}
      />
    {/key}

    {#if printJobsOpen}
      <PrintJobsDialog
        jobs={print.jobs}
        reachable={print.reachable}
        onReprint={(job) => {
          reprintJob = job;
        }}
        onClose={() => {
          printJobsOpen = false;
        }}
      />
    {/if}

    {#key reprintJob?.id}
      {#if reprintJob}
        {@const job = reprintJob}
        <ReprintDialog
          {job}
          onReprint={(copies, note) => print.reprint(job.id, copies, note)}
          onClose={() => {
            reprintJob = null;
          }}
        />
      {/if}
    {/key}

    {#key cancelPrintJob?.id}
      <ConfirmDialog
        open={cancelPrintJob != null}
        title={cancelPrintJob
          ? copy.printCancelTitle(cancelPrintJob.boothNumber, cancelPrintJob.copies)
          : ""}
        needsNote
        errors={printErrors}
        onConfirm={async (note) => {
          if (cancelPrintJob) await print.cancel(cancelPrintJob.id, note!);
        }}
        onClose={() => {
          cancelPrintJob = null;
        }}
      />
    {/key}

    {#if paperPrinter}
      {@const printer = paperPrinter}
      <PaperDialog
        {printer}
        onLoaded={(sheets) => print.paperLoaded(printer.id, sheets)}
        onClose={() => {
          paperPrinter = null;
        }}
      />
    {/if}

    {#key openShiftDlg ? "open-shift" : "open-off"}
      <OpenShiftDialog
        open={openShiftDlg}
        onOpen={async (staffName, openingAmountVnd) => {
          const api = apiRef;
          if (!api) return;
          await api.openShift({ staffName, openingAmountVnd });
          await board.refreshAll();
        }}
        onClose={() => {
          openShiftDlg = false;
        }}
      />
    {/key}

    {#key closeShiftDlg ? "close-shift" : "close-off"}
      <CloseShiftDialog
        open={closeShiftDlg}
        shift={board.shiftState.shift}
        cashEntries={board.cashEntries}
        onCloseShift={async (counted, note) => {
          const api = apiRef;
          if (!api) throw new ApiError("network");
          return api.closeShift({ countedAmountVnd: counted, note });
        }}
        onDone={() => {}}
        onDismiss={() => {
          closeShiftDlg = false;
          void board.refreshAll();
        }}
      />
    {/key}

    {#key manualOpen}
      <ManualTicketDialog
        open={manualOpen}
        catalog={board.catalog}
        {hasOpenShift}
        bankOnline={board.status?.paymentOnline !== false}
        onCheckCode={(code) => {
          const api = apiRef;
          if (!api) throw new ApiError("network");
          return api.repeatOffer(code);
        }}
        onCreate={async (body) => {
          const api = apiRef;
          if (!api) throw new ApiError("network");
          const res = await api.createManualTicket(body);
          board.addOrder(res.order);
          selectedId = res.order.id;
          if (res.handover) {
            handover = res.handover;
            await board.refreshAll();
          } else {
            transferId = res.order.id;
          }
        }}
        onClose={() => {
          manualOpen = false;
        }}
      />
    {/key}

    <HandoverDialog
      {handover}
      onClose={() => {
        handover = null;
      }}
    />

    {#if panelOpen}
      <MockPanel />
    {/if}
  </div>
{/if}