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
}

export type NeedsActionReason =
  | "awaiting_cash"
  | "late_no_ticket"
  | "wrong_amount"
  | "duplicate"
  | null;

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
  lang: Lang;
  zaloPhone: string | null;
  zalo: "none" | "queued" | "sent" | "failed";
  createdAt: string;
  expiresAt: string;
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
}

export interface ErrorBody {
  error: { code: string; message: string };
}

export interface OrderHandoverResponse {
  order: StaffOrder;
  handover: Handover;
}

export interface StreamHandlers {
  onOrder?: (order: StaffOrder) => void;
  onDevice?: (device: DeviceStatus) => void;
  onStatus?: (status: StaffStatus) => void;
  onCatalog?: () => void;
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
  createManualTicket(body: ManualTicketRequest): Promise<OrderHandoverResponse>;
  listDevices(): Promise<DeviceStatus[]>;
  resetDevice(id: string): Promise<void>;
  subscribe(handlers: StreamHandlers): () => void;
}