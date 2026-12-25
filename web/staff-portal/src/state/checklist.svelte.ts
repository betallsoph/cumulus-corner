import { ApiError, loadStaffApi } from "../api/index.ts";
import type { Checklist, ChecklistKind, StaffApi } from "../api/types.ts";
import { checklistCheckSec } from "../config.ts";

export interface OpenChecklist {
  /** Null until the first answer. */
  readonly list: Checklist | null;
  /** The last question was answered. What is shown may be old when it was not. */
  readonly reachable: boolean;
  /** A press is on its way to the server. */
  readonly busy: boolean;
  /** Asks at once instead of waiting for the next round. */
  refresh: () => Promise<void>;
  tick: (key: string, done: boolean) => Promise<void>;
  skip: (key: string, staffName: string, note: string | null) => Promise<void>;
  finish: (staffName: string) => Promise<void>;
  restart: () => Promise<void>;
  start: () => () => void;
}

/** One list while it is open on screen: the server checks everything again with every question. */
export function createChecklist(kind: ChecklistKind): OpenChecklist {
  let list = $state<Checklist | null>(null);
  let reachable = $state(true);
  let busy = $state(false);

  let presses = 0;
  let asking: Promise<void> | null = null;
  let askAgain = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ask = async () => {
    const before = presses;
    try {
      const answer = await (await loadStaffApi()).getChecklist(kind);
      // Asked before a press that has been answered since: it does not know about that press.
      if (presses === before) list = answer;
      else askAgain = true;
      reachable = true;
    } catch {
      reachable = false;
    }
  };

  const refresh = (): Promise<void> => {
    if (asking) {
      askAgain = true;
      return asking;
    }
    clearTimeout(timer);
    asking = (async () => {
      do {
        askAgain = false;
        await ask();
      } while (askAgain && !stopped);
      asking = null;
      // A finished list no longer changes.
      if (!stopped && !list?.finishedAt) {
        timer = setTimeout(() => void refresh(), checklistCheckSec * 1000);
      }
    })();
    return asking;
  };

  const press = async (work: (api: StaffApi) => Promise<Checklist>) => {
    if (busy) return;
    busy = true;
    presses += 1;
    try {
      list = await work(await loadStaffApi());
      reachable = true;
      // Beginning again needs the rounds that a finished list has stopped.
      if (!list.finishedAt && !asking) {
        clearTimeout(timer);
        timer = setTimeout(() => void refresh(), checklistCheckSec * 1000);
      }
    } catch (e) {
      // A refusal means that the list on screen is old.
      if (e instanceof ApiError && e.kind !== "network") void refresh();
      throw e;
    } finally {
      presses += 1;
      busy = false;
    }
  };

  return {
    get list() {
      return list;
    },
    get reachable() {
      return reachable;
    },
    get busy() {
      return busy;
    },
    refresh,
    tick: (key, done) => press((api) => api.tickChecklistItem(kind, { key, done })),
    skip: (key, staffName, note) =>
      press((api) => api.skipChecklistItem(kind, { key, staffName, note })),
    finish: (staffName) => press((api) => api.finishChecklist(kind, staffName)),
    restart: () => press((api) => api.restartChecklist(kind)),
    start() {
      stopped = false;
      void refresh();
      return () => {
        stopped = true;
        clearTimeout(timer);
      };
    },
  };
}
