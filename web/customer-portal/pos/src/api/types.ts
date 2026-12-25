// Types per contract §8.2 — source: shared-contracts/schemas/

export type Lang = "vi" | "en";
export type Text = { vi: string; en: string };

/** A strip is 2x6 inches, a large print is 4x6. */
export interface Prints {
  shape: "strip" | "large";
  count: number;
}

export interface Package {
  id: string;
  tier: number;
  name: Text;
  priceVnd: number;
  minutes: { total: number; shoot: number; select: number };
  poses: number | null;
  prints: Prints;
  outputs: Text;
  digital: boolean;
  highlight: boolean;
  maxPeople: number | null;
}

export interface Catalog {
  /** Percent off another round the same day; 0 turns the offer off. */
  repeatPercentOff: number;
  packages: Package[];
}

/** What another round costs with a usable old ticket code, by package id. */
export interface RepeatOffer {
  percentOff: number;
  prices: Record<string, number>;
}

export interface PosStatus {
  queue: { groupsWaiting: number; estimatedMinutes: number } | null;
  paymentOnline: boolean;
  serverTime: string;
}

export type OrderStatus =
  | "awaiting_payment"
  | "awaiting_cash"
  | "paid"
  | "paid_late"
  | "duplicate"
  | "wrong_amount"
  | "expired"
  | "cancelled";

export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  method: "bank" | "cash";
  packageId: string;
  people: number;
  amountVnd: number;
  /** Already taken off amountVnd. */
  discountVnd?: number;
  lang: Lang;
  zaloPhone: string | null;
  createdAt: string;
  expiresAt: string;
  bank: {
    qrPayload: string;
    transferNote: string;
    expiresAt: string;
  } | null;
  ticket: {
    queueNumber: string;
    pin: string;
    issuedAt: string;
    expiresAt: string;
  } | null;
}

export interface CreateOrderRequest {
  packageId: string;
  people: number;
  zaloPhone: string | null;
  zaloConsent: boolean;
  lang: Lang;
  method: "bank" | "cash";
  /** Code of a ticket used today, for the repeat discount. */
  repeatCode?: string;
}

export type Screen =
  | "idle"
  | "package"
  | "info"
  | "payment"
  | "done"
  | "cash"
  | "counter"
  | "paused";

export interface Heartbeat {
  screen: Screen;
  lang: Lang;
  orderId: string | null;
  build: string;
  at: string;
}

export interface ErrorBody {
  error: { code: string; message: string };
}

export interface PosApi {
  readonly mock: boolean;
  getCatalog(): Promise<Catalog>;
  getStatus(): Promise<PosStatus>;
  repeatOffer(code: string): Promise<RepeatOffer>;
  createOrder(req: CreateOrderRequest): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  payCash(id: string): Promise<Order>;
  renew(id: string): Promise<Order>;
  leave(id: string): Promise<void>;
  heartbeat(hb: Heartbeat): Promise<void>;
  subscribe(h: StreamHandlers): () => void;
}

export interface StreamHandlers {
  onOrder(order: Order): void;
  onStatus(status: PosStatus): void;
  onCatalog(): void;
  onReset(): void;
  onConnection(up: boolean): void;
}

declare global {
  interface Window {
    __posMock?: PosMockControls;
  }
}

/** Mock server controls for tests (plan §9) */
export interface PosMockControls {
  pay(kind: "ok" | "wrong" | "late-ticket" | "late-no-ticket"): void;
  confirmCash(): void;
  staffReset(): void;
  staffCancel(): void;
  bank(online: boolean): void;
  hub(up: boolean): void;
  stream(up: boolean): void;
  queue(delta: number): void;
  heartbeats(): Heartbeat[];
  renewOrder(id: string): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  /** Drop in-memory orders/timers (e2e fresh=1 when the module singleton survives). */
  resetRuntime(): void;
  /** Run due mock jobs at the current clock (after Playwright clock.runFor). */
  flushTimers(): void;
}