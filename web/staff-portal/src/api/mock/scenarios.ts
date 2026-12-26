import { mockHubDownDurationMs, mockHubUpBeforeMs } from "../../config.ts";

export type ScenarioName =
  | "demo"
  | "quiet"
  | "rush"
  | "ipad-offline"
  | "two-ipads"
  | "bank-off"
  | "stream-down"
  | "hub-down"
  | "conflict"
  | "zalo-fail"
  | "unauthorized";

export const ALL_SCENARIOS: ScenarioName[] = [
  "demo",
  "quiet",
  "rush",
  "ipad-offline",
  "two-ipads",
  "bank-off",
  "stream-down",
  "hub-down",
  "conflict",
  "zalo-fail",
  "unauthorized",
];

export interface ScenarioConfig {
  name: ScenarioName;
  queue: { groupsWaiting: number; estimatedMinutes: number } | null;
  paymentOnline: boolean;
  unauthorized: boolean;
  streamUp: boolean;
  hubDownUntilMs: number | null;
  /** Hub answers normally for this long after mock start, then stays down for hubDownUntilMs. */
  hubUpBeforeMs: number | null;
  ipadOfflineAtMs: number | null;
  ipadOnlineAtMs: number | null;
  twoIpads: boolean;
  autoOrderEveryMs: number | null;
  autoCashOrderAfterMs: number | null;
  conflictOnConfirmCash: boolean;
}

export function readDemoFromLocation(): string {
  if (typeof location === "undefined") return "demo";
  const params = new URLSearchParams(location.search);
  return params.get("demo") ?? "demo";
}

/** Opened with `?checklist=<name>`, see CHECKLIST_SCENARIOS. */
export function readChecklistFromLocation(): string {
  if (typeof location === "undefined") return "ok";
  return new URLSearchParams(location.search).get("checklist") ?? "ok";
}

export function resolveScenario(name: string): ScenarioConfig {
  const n = (name || "demo") as ScenarioName;
  const base: ScenarioConfig = {
    name: n,
    queue: { groupsWaiting: 2, estimatedMinutes: 15 },
    paymentOnline: true,
    unauthorized: false,
    streamUp: true,
    hubDownUntilMs: null,
    hubUpBeforeMs: null,
    ipadOfflineAtMs: null,
    ipadOnlineAtMs: null,
    twoIpads: false,
    autoOrderEveryMs: 20_000,
    autoCashOrderAfterMs: 10_000,
    conflictOnConfirmCash: false,
  };

  switch (n) {
    case "quiet":
      return {
        ...base,
        queue: { groupsWaiting: 0, estimatedMinutes: 0 },
        autoOrderEveryMs: null,
        autoCashOrderAfterMs: null,
      };
    case "rush":
      return {
        ...base,
        queue: { groupsWaiting: 8, estimatedMinutes: 50 },
        autoOrderEveryMs: null,
        autoCashOrderAfterMs: null,
      };
    case "ipad-offline":
      return { ...base, ipadOfflineAtMs: 10_000, ipadOnlineAtMs: 40_000 };
    case "two-ipads":
      return { ...base, twoIpads: true };
    case "bank-off":
      return { ...base, paymentOnline: false };
    case "stream-down":
      return { ...base, streamUp: false };
    case "hub-down":
      return {
        ...base,
        hubUpBeforeMs: mockHubUpBeforeMs,
        hubDownUntilMs: mockHubDownDurationMs,
        autoOrderEveryMs: null,
        autoCashOrderAfterMs: null,
      };
    case "conflict":
      return { ...base, conflictOnConfirmCash: true, autoCashOrderAfterMs: 5_000 };
    case "zalo-fail":
      return base;
    case "unauthorized":
      return { ...base, unauthorized: true, autoOrderEveryMs: null };
    default:
      return base;
  }
}