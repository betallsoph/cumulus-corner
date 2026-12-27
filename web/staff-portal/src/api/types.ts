export type Lang = "vi" | "en";

export type OrderStatus =
  | "awaiting_payment"
  | "awaiting_cash"
  | "paid"
  | "paid_late"
  | "duplicate"
  | "wrong_amount"
  | "expired"
  | "cancelled";

export type Screen =
  | "idle"
  | "package"
  | "info"
  | "payment"
  | "done"
  | "cash"
  | "counter"
  | "paused";

export interface Package {
  id: string;
  tier: number;
  name: { vi: string; en: string };
  priceVnd: number;
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;
  outputs: { vi: string; en: string };
  digital: boolean;
  highlight: boolean;
  maxPeople: number | null;
}

export interface Catalog {
  /** Percent off another round the same day. */
  repeatPercentOff: number;
  packages: Package[];
}

export interface Queue {
  groupsWaiting: number;
  estimatedMinutes: number;
}

export interface StaffStatus {
  queue: Queue | null;
  paymentOnline: boolean;
  serverTime: string;
  shop: { code: string; name: string };
}

export interface Payment {
  amountVnd: number;
  at: string;
  ref: string;
}

export type HistoryAction =
  | "created"
  | "payment"
  | "left"
  | "expired"
  | "ticket_issued"
  | "cash_confirmed"
  | "resolved"
  | "cancelled"
  | "pin_revealed"
  | "ticket_reopened"
  | "zalo_sent"
  | "zalo_failed";

export interface HistoryEntry {
  at: string;
  action: HistoryAction;
  note: string | null;
  by: string | null;
}

export interface StaffTicket {
  queueNumber: string;
  issuedAt: string;
  expiresAt: string;
  usedAt?: string | null;
  usedByBooth?: number | null;
}

export type NeedsActionReason =
  | "awaiting_cash"
  | "late_no_ticket"
  | "wrong_amount"
  | "duplicate"
  | null;

/** What a customer scans to pay by transfer. */
export interface Bank {
  qrPayload: string;
  transferNote: string;
  expiresAt: string;
}

export interface StaffOrder {
  id: string;
  code: string;
  shopCode: string;
  source: "ipad" | "manual";
  deviceId: string | null;
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  /** Already taken off amountVnd: another round the same day. */
  discountVnd?: number;
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
  /** Only for a hand-sold transfer still waiting for the money. */
  bank?: Bank | null;
  payments: Payment[];
  ticket: StaffTicket | null;
  needsAction: boolean;
  needsActionReason: NeedsActionReason;
  history: HistoryEntry[];
}

export interface Handover {
  orderId: string;
  code: string;
  queueNumber: string;
  pin: string;
  expiresAt: string;
}

export interface DeviceStatus {
  id: string;
  name: string;
  online: boolean;
  lastSeenAt: string | null;
  screen: Screen | null;
  lang: Lang | null;
  orderId: string | null;
  orderCode: string | null;
  build: string | null;
  resetPending: boolean;
}

export interface NoteRequest {
  note: string;
}

export interface ManualTicketRequest {
  packageId: string;
  people: number;
  note: string | null;
  /** Missing means cash. */
  method?: "cash" | "bank";
  /** 6-digit code of a ticket used today, for the discount. */
  repeatCode?: string;
}

export interface ManualTicketResponse {
  order: StaffOrder;
  /** Null for a transfer: there is no ticket before the money. */
  handover: Handover | null;
}

/** Prices for another round the same day, by package id. */
export interface RepeatOffer {
  percentOff: number;
  prices: Record<string, number>;
}

export interface ErrorBody {
  error: { code: string; message: string };
}

export interface OrderHandoverResponse {
  order: StaffOrder;
  handover: Handover;
}

export type ShiftStatus = "open" | "closed";

export interface Shift {
  id: string;
  shopCode: string;
  staffName: string;
  openedAt: string;
  openingAmountVnd: number;
  closedAt: string | null;
  countedAmountVnd: number | null;
  note: string | null;
  status: ShiftStatus;
  cashCollectedVnd: number;
  expectedAmountVnd: number | null;
  differenceVnd: number | null;
}

export interface ShiftState {
  shift: Shift | null;
  lastClosed: Shift | null;
  entries: CashEntry[];
  cashCollectedVnd: number;
}

export interface OpenShiftRequest {
  staffName: string;
  openingAmountVnd: number;
}

export interface CloseShiftRequest {
  countedAmountVnd: number;
  note: string | null;
}

export type CashEntrySource = "ticket_order" | "manual_ticket" | "addon";

export interface CashEntry {
  at: string;
  amountVnd: number;
  source: CashEntrySource;
  referenceId: string;
}

export type DifferenceLevel = "match" | "small" | "alert";

export interface ShiftCloseResult {
  shift: Shift;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  level: DifferenceLevel;
  entries: CashEntry[];
  alert: DiscrepancyAlert | null;
}

export type DiscrepancyType = "close" | "handover";

export interface DiscrepancyAlert {
  id: string;
  shiftId: string;
  shopCode: string;
  type: DiscrepancyType;
  expectedAmountVnd: number;
  countedAmountVnd: number;
  differenceVnd: number;
  note: string | null;
  recipients: string[];
  createdAt: string;
}

export type AddonOrderStatus =
  | "awaiting_cash"
  | "awaiting_payment"
  | "paid"
  | "cancelled";

export type AddonPrintState = "none" | "waiting_to_print";

export type AddonItemId = "extra_print" | "digital_upgrade" | "reshoot_1" | "reshoot_3";

export interface AddonLineItem {
  id: AddonItemId;
  quantity: number;
  amountVnd: number;
}

export interface AddonOrder {
  id: string;
  boothNumber: number;
  items: AddonLineItem[];
  totalVnd: number;
  paymentMethod: "cash" | "qr";
  status: AddonOrderStatus;
  cancelReason: string | null;
  printState: AddonPrintState;
  digitalUnlocked: boolean;
  createdAt: string;
  paidAt: string | null;
  code?: string;
  /** Only while the QR code is shown. */
  bank?: Bank | null;
  sessionId?: string | null;
}

export interface CancelAddonRequest {
  reason: string;
}

export type UnmatchedReason = "no_order" | "addon_wrong_amount" | "addon_not_waiting";

/** Incoming transfer that no order could take. */
export interface UnmatchedPayment {
  id: string;
  provider: string;
  ref: string;
  amountVnd: number;
  note: string;
  at: string;
  reason: UnmatchedReason;
  suggestedCode: string | null;
  resolvedAt: string | null;
  resolveNote: string | null;
  resolvedCode: string | null;
}

export interface ResolvePaymentRequest {
  note: string;
  /** Attaches the money to that order; null only records the note. */
  orderCode: string | null;
}

/** A booth that may not redeem tickets until lockedUntil. */
export interface BoothLock {
  boothNumber: number;
  lockedUntil: string;
}

export type ChecklistKind = "opening" | "closing";

export type ChecklistCheck =
  | "database"
  | "disk"
  | "internet"
  | "cloud"
  | "bank"
  | "photos_sent"
  | "printer"
  | "ipad"
  | "drawer_open"
  | "test_print"
  | "test_shot"
  | "ticket_sales"
  | "booth_empty"
  | "orders_waiting"
  | "prints_waiting"
  | "drawer_closed"
  | "clean_booth"
  | "switch_off";

/** Done: ok and skipped. Does not count: off. The others still hold the list up. */
export type ChecklistItemState = "ok" | "waiting" | "problem" | "todo" | "off" | "skipped";

export type ChecklistReason =
  | "no_answer"
  | "not_connected"
  | "never_used"
  | "low_disk"
  | "photos_waiting"
  | "photos_failed"
  | "booth_sending"
  | "printer_offline"
  | "printer_stopped"
  | "paper_low"
  | "ipad_offline"
  | "shift_not_open"
  | "shift_left_open"
  | "shift_not_counted"
  | "shift_still_open"
  | "customer_buying"
  | "customer_in_booth"
  | "orders_waiting"
  | "prints_waiting"
  | "print_stuck";

export type ChecklistSkipReason = "tomorrow" | "cash_only" | "send_later" | "out_of_use";

export interface ChecklistItem {
  /** Sent back unchanged to tick or skip this item. */
  key: string;
  check: ChecklistCheck;
  /** Name of the printer or iPad, number of the booth. */
  subject: string | null;
  by: "machine" | "person";
  state: ChecklistItemState;
  reason: ChecklistReason | null;
  count: number | null;
  at: string | null;
  /** What skipping it would mean; null when it cannot be skipped. */
  skip: ChecklistSkipReason | null;
  mark: { at: string; staffName: string | null; note: string | null } | null;
}

export interface Checklist {
  kind: ChecklistKind;
  day: string;
  checkedAt: string;
  items: ChecklistItem[];
  /** Nothing holds the list up. */
  ready: boolean;
  finishedAt: string | null;
  finishedBy: string | null;
}

export interface ChecklistDone {
  finishedAt: string | null;
  finishedBy: string | null;
}

export interface ChecklistsToday {
  day: string;
  opensAt: string;
  closingDueAt: string;
  closesAt: string;
  opening: ChecklistDone;
  closing: ChecklistDone;
}

export interface ChecklistTickRequest {
  key: string;
  /** False takes back a tick or a skip. */
  done: boolean;
}

export interface ChecklistSkipRequest {
  key: string;
  staffName: string;
  note: string | null;
}

/** A skipped checklist item, reported to the same people as a cash difference. */
export interface ChecklistSkipAlert {
  id: string;
  shopCode: string;
  type: "checklist_skip";
  checklist: ChecklistKind;
  check: ChecklistCheck;
  subject: string | null;
  reason: ChecklistSkipReason;
  staffName: string;
  note: string | null;
  recipients: string[];
  createdAt: string;
}

export type StaffAlert = DiscrepancyAlert | ChecklistSkipAlert;

export interface StreamHandlers {
  onOrder?: (order: StaffOrder) => void;
  onDevice?: (device: DeviceStatus) => void;
  onStatus?: (status: StaffStatus) => void;
  onCatalog?: () => void;
  onShift?: (state: ShiftState) => void;
  onAddon?: (order: AddonOrder) => void;
  onAlert?: (alert: StaffAlert) => void;
  onUnmatchedPayment?: (payment: UnmatchedPayment) => void;
  onBoothLock?: (lock: BoothLock) => void;
  onChecklists?: (today: ChecklistsToday) => void;
  onDisconnect?: () => void;
  onConnect?: () => void;
}

export interface StaffApi {
  readonly mock: boolean;
  getStatus(): Promise<StaffStatus>;
  getCatalog(): Promise<Catalog>;
  listOrders(day?: string): Promise<StaffOrder[]>;
  getOrder(id: string): Promise<StaffOrder>;
  confirmCash(id: string): Promise<OrderHandoverResponse>;
  issueTicket(id: string, body: NoteRequest): Promise<OrderHandoverResponse>;
  resolve(id: string, body: NoteRequest): Promise<StaffOrder>;
  cancel(id: string, body: NoteRequest): Promise<StaffOrder>;
  revealPin(id: string): Promise<Handover>;
  /** A new code for a ticket whose booth broke down before anything was printed. */
  reopenTicket(id: string, body: NoteRequest): Promise<OrderHandoverResponse>;
  repeatOffer(code: string): Promise<RepeatOffer>;
  createManualTicket(body: ManualTicketRequest): Promise<ManualTicketResponse>;
  listDevices(): Promise<DeviceStatus[]>;
  resetDevice(id: string): Promise<void>;
  getShift(): Promise<ShiftState>;
  openShift(body: OpenShiftRequest): Promise<Shift>;
  closeShift(body: CloseShiftRequest): Promise<ShiftCloseResult>;
  listShifts(day?: string): Promise<Shift[]>;
  listAlerts(day?: string): Promise<StaffAlert[]>;
  listAddons(day?: string): Promise<AddonOrder[]>;
  confirmAddonCash(id: string): Promise<AddonOrder>;
  showAddonQr(id: string): Promise<AddonOrder>;
  cancelAddon(id: string, body: CancelAddonRequest): Promise<AddonOrder>;
  listUnmatchedPayments(day?: string): Promise<UnmatchedPayment[]>;
  resolvePayment(id: string, body: ResolvePaymentRequest): Promise<UnmatchedPayment>;
  getChecklists(): Promise<ChecklistsToday>;
  /** Checks everything again, so it may take a few seconds. */
  getChecklist(kind: ChecklistKind): Promise<Checklist>;
  tickChecklistItem(kind: ChecklistKind, body: ChecklistTickRequest): Promise<Checklist>;
  skipChecklistItem(kind: ChecklistKind, body: ChecklistSkipRequest): Promise<Checklist>;
  finishChecklist(kind: ChecklistKind, staffName: string): Promise<Checklist>;
  restartChecklist(kind: ChecklistKind): Promise<Checklist>;
  /** Mock-only: cash entries for the open shift (empty when no shift). */
  subscribe(handlers: StreamHandlers): () => void;
}