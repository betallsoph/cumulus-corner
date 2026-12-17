import type { Order } from "../types.ts";
const STORAGE_KEY = "pos.mock.v1";

export interface MockPersistedState {
  scenario: string;
  orders: Record<string, Order>;
  codeSeq: number;
  queueSeq: number;
  bankOnline: boolean;
  hubForced: boolean;
}

function session(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}

export function loadMockPersisted(scenario: string): MockPersistedState | null {
  const s = session();
  if (!s) return null;
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as MockPersistedState;
    if (data.scenario !== scenario) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveMockPersisted(data: MockPersistedState): void {
  const s = session();
  if (!s) return;
  try {
    s.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // page still runs
  }
}

/** Tests / clear when switching scenario manually */
export function clearMockPersisted(): void {
  const s = session();
  if (!s) return;
  try {
    s.removeItem(STORAGE_KEY);
  } catch {
    // page still runs
  }
}