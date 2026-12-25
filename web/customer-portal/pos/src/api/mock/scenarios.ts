// Mock server scenarios — plan §9

/** Code of a ticket already used today, so the repeat discount can be tried. */
export const MOCK_USED_CODE = "246810";

export type ScenarioName =
  | "demo"
  | "empty"
  | "busy"
  | "slow"
  | "cash"
  | "cash-late"
  | "expire"
  | "late"
  | "late-counter"
  | "wrong"
  | "duplicate"
  | "bank-off"
  | "bank-drop"
  | "hub-down"
  | "hub-drop"
  | "stream-down"
  | "reset"
  | "staff-cancel"
  | "unauthorized";

export interface ScenarioQueue {
  groupsWaiting: number;
  estimatedMinutes: number;
}

export interface ScenarioConfig {
  name: ScenarioName;
  queue: ScenarioQueue | null;
  paymentOnline: boolean;
  unauthorized: boolean;
  hubDownUntilMs: number | null;
  streamUp: boolean;
  /** After bank order, ms until auto-pay (null = no auto-pay) */
  payAfterMs: number | null;
  payKind: "ok" | "wrong" | "late-ticket" | "late-no-ticket" | null;
  qrLifeMs: number;
  cashConfirmAfterMs: number | null;
  bankDropAfterMs: number | null;
  hubDropAfterMs: number | null;
  hubRestoreAfterMs: number | null;
  staffResetAfterMs: number | null;
  staffCancelAfterMs: number | null;
}

const DEFAULT_QR_MS = 5 * 60 * 1000;

export function resolveScenario(name: string): ScenarioConfig {
  const n = (name || "demo") as ScenarioName;
  const base: ScenarioConfig = {
    name: n,
    queue: { groupsWaiting: 2, estimatedMinutes: 15 },
    paymentOnline: true,
    unauthorized: false,
    hubDownUntilMs: null,
    streamUp: true,
    payAfterMs: 8000,
    payKind: "ok",
    qrLifeMs: DEFAULT_QR_MS,
    cashConfirmAfterMs: null,
    bankDropAfterMs: null,
    hubDropAfterMs: null,
    hubRestoreAfterMs: null,
    staffResetAfterMs: null,
    staffCancelAfterMs: null,
  };

  switch (n) {
    case "empty":
      return { ...base, queue: { groupsWaiting: 0, estimatedMinutes: 0 } };
    case "busy":
      return { ...base, queue: { groupsWaiting: 6, estimatedMinutes: 45 } };
    case "slow":
      return { ...base, payAfterMs: 50_000 };
    case "cash":
      return {
        ...base,
        payAfterMs: null,
        cashConfirmAfterMs: 10_000,
      };
    case "cash-late":
      return {
        ...base,
        payAfterMs: null,
        cashConfirmAfterMs: 60_000,
      };
    case "expire":
      return {
        ...base,
        payAfterMs: null,
        qrLifeMs: 20_000,
      };
    case "late":
      return {
        ...base,
        qrLifeMs: 20_000,
        payAfterMs: 30_000,
        payKind: "late-ticket",
      };
    case "late-counter":
      return {
        ...base,
        qrLifeMs: 20_000,
        payAfterMs: 30_000,
        payKind: "late-no-ticket",
      };
    case "wrong":
      return { ...base, payKind: "wrong" };
    case "duplicate":
      return { ...base, payKind: "ok", name: n };
    case "bank-off":
      return { ...base, paymentOnline: false, payAfterMs: null };
    case "bank-drop":
      return { ...base, payAfterMs: null, bankDropAfterMs: 5000 };
    case "hub-down":
      return {
        ...base,
        hubDownUntilMs: 30_000,
        payAfterMs: null,
      };
    case "hub-drop":
      return {
        ...base,
        hubDropAfterMs: 5000,
        hubRestoreAfterMs: 45_000,
        payAfterMs: 20_000,
      };
    case "stream-down":
      return { ...base, streamUp: false };
    case "reset":
      return { ...base, staffResetAfterMs: 15_000 };
    case "staff-cancel":
      return { ...base, staffCancelAfterMs: 10_000, payAfterMs: null };
    case "unauthorized":
      return { ...base, unauthorized: true, payAfterMs: null };
    default:
      return base;
  }
}

/** All 19 scenarios from plan §9 */
export const ALL_SCENARIOS: ScenarioName[] = [
  "demo",
  "empty",
  "busy",
  "slow",
  "cash",
  "cash-late",
  "expire",
  "late",
  "late-counter",
  "wrong",
  "duplicate",
  "bank-off",
  "bank-drop",
  "hub-down",
  "hub-drop",
  "stream-down",
  "reset",
  "staff-cancel",
  "unauthorized",
];

export function readDemoFromLocation(): string {
  if (typeof location === "undefined") return "demo";
  return new URLSearchParams(location.search).get("demo") ?? "demo";
}