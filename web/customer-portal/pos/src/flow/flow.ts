import type { Catalog, Lang, Order, Package, PosStatus, RepeatOffer } from "../api/types.ts";
import {
  cashReturnSec,
  counterReturnSec,
  defaultMaxPeople,
  doneReturnSec,
  hubLostAfterFails,
  hubLostOnPaymentGraceSec,
  idleTimeoutSec,
  idleWarnSec,
  pausedRetrySec,
  qrExpiredReturnSec,
} from "../config.ts";
import { isValidVnMobile, toZaloFormat } from "../phone.ts";
import { readCurrentOrderId } from "../storage.ts";

/** Ticket / cash restore window — plan §6.3 */
const TICKET_RECOVERY_MS = 30_000;
const CASH_RECOVERY_MS = 30_000;

const TICKET_CODE_LENGTH = 6;

export type ScreenKind =
  | "idle"
  | "package"
  | "info"
  | "payment"
  | "done"
  | "cash"
  | "counter"
  | "paused";

export type PaymentPhase =
  | "creating"
  | "createFailed"
  | "4a"
  | "4b"
  | "4c"
  | "4c-drop"
  | "4d";

export type CounterReason = "wrong_amount" | "paid_late" | "cancelled";
export type PausedReason = "hub" | "unauthorized";

export type RepeatError = "refused" | "locked" | "network";

/** Typing an old ticket code, on top of the package screen. */
export interface RepeatEntry {
  digits: string;
  checking: boolean;
  error: RepeatError | null;
}

export interface FlowState {
  screen: ScreenKind;
  paymentPhase: PaymentPhase | null;
  counterReason: CounterReason | null;
  pausedReason: PausedReason | null;
  lang: Lang;
  catalog: Catalog | null;
  status: PosStatus | null;
  selectedPackageId: string | null;
  people: number | null;
  repeatEntry: RepeatEntry | null;
  repeatOffer: (RepeatOffer & { code: string }) | null;
  phoneDigits: string;
  zaloConsent: boolean;
  order: Order | null;
  lastTouchAt: number;
  screenEnteredAt: number;
  idleWarning: boolean;
  consecutiveNetworkFails: number;
  hubLostSince: number | null;
  streamConnected: boolean;
  doneReturnAt: number | null;
  cashReturnAt: number | null;
  counterReturnAt: number | null;
  qrExpiredIdleAt: number | null;
  /** Seconds left on Done auto-return (restore) */
  doneReturnRemainingSec: number | null;
  zaloSkipped: boolean;
  /** Next restore attempt on screen C (pausedRetrySec) */
  nextPausedRetryAt: number | null;
  /** Waiting for new QR from renewQr — do not treat old bank code as expired */
  renewInFlightUntil: number | null;
}

export type FlowEvent =
  | { type: "start"; lang: Lang }
  | { type: "setLang"; lang: Lang }
  | { type: "selectPackage"; packageId: string }
  | { type: "selectPeople"; n: number }
  | { type: "repeatOpen" }
  | { type: "repeatClose" }
  | { type: "repeatDigit"; d: string }
  | { type: "repeatDelete" }
  | { type: "repeatClear" }
  | { type: "repeatOffered"; code: string; offer: RepeatOffer }
  | { type: "repeatRefused"; code: string; error: RepeatError }
  | { type: "continue" }
  | { type: "back" }
  | { type: "phoneDigit"; d: string }
  | { type: "phoneDelete" }
  | { type: "phoneClear" }
  | { type: "toggleConsent" }
  | { type: "skipZalo" }
  | { type: "payCash" }
  | { type: "renewQr" }
  | { type: "retryCreate" }
  | { type: "changePackage" }
  | { type: "toIdle" }
  | { type: "done" }
  | { type: "stillHere" }
  | { type: "touch" }
  | { type: "catalogLoaded"; catalog: Catalog }
  | { type: "statusLoaded"; status: PosStatus }
  | { type: "orderCreated"; order: Order }
  | {
      type: "orderCreateFailed";
      kind: "invalid" | "paymentOffline" | "network" | "unauthorized";
    }
  | { type: "orderUpdated"; order: Order }
  | { type: "statusUpdated"; status: PosStatus }
  | { type: "staffReset" }
  | { type: "streamConnection"; up: boolean }
  | { type: "apiSuccess" }
  | { type: "apiNetworkError" }
  | { type: "apiUnauthorized" }
  | { type: "recoverBegin" }
  | { type: "recoverFailed" }
  | {
      type: "recoverResult";
      catalog: Catalog;
      status: PosStatus;
      order: Order | null;
      storedOrderId: string | null;
    }
  | { type: "tick" };

export type FlowEffect =
  | { type: "loadCatalog" }
  | { type: "fetchStatus" }
  | { type: "checkRepeatCode"; code: string }
  | { type: "createOrder"; method: "bank" | "cash" }
  | { type: "payCash" }
  | { type: "renewOrder" }
  | { type: "leaveOrder" }
  | { type: "saveOrderId"; id: string }
  | { type: "clearOrderId" }
  | { type: "fetchOrder"; id: string }
  | { type: "runRecovery" };

export interface StepResult {
  state: FlowState;
  effects: FlowEffect[];
}

export function initialFlowState(now: number): FlowState {
  return {
    screen: "idle",
    paymentPhase: null,
    counterReason: null,
    pausedReason: null,
    lang: "vi",
    catalog: null,
    status: null,
    selectedPackageId: null,
    people: null,
    repeatEntry: null,
    repeatOffer: null,
    phoneDigits: "",
    zaloConsent: false,
    order: null,
    lastTouchAt: now,
    screenEnteredAt: now,
    idleWarning: false,
    consecutiveNetworkFails: 0,
    hubLostSince: null,
    streamConnected: true,
    doneReturnAt: null,
    cashReturnAt: null,
    counterReturnAt: null,
    qrExpiredIdleAt: null,
    doneReturnRemainingSec: null,
    zaloSkipped: false,
    nextPausedRetryAt: null,
    renewInFlightUntil: null,
  };
}

function touch(state: FlowState, now: number): FlowState {
  return {
    ...state,
    lastTouchAt: now,
    idleWarning: false,
    qrExpiredIdleAt: state.paymentPhase === "4b" ? null : state.qrExpiredIdleAt,
  };
}

function pkgMaxPeople(catalog: Catalog | null, packageId: string | null): number {
  if (!catalog || !packageId) return defaultMaxPeople;
  const p = catalog.packages.find((x) => x.id === packageId);
  return p?.maxPeople ?? defaultMaxPeople;
}

function selectedPackage(
  catalog: Catalog | null,
  id: string | null,
): Package | null {
  if (!catalog || !id) return null;
  return catalog.packages.find((p) => p.id === id) ?? null;
}

function goIdle(state: FlowState, now: number, effects: FlowEffect[]): StepResult {
  effects.push({ type: "clearOrderId" });
  effects.push({ type: "loadCatalog" });
  return {
    state: {
      ...state,
      screen: "idle",
      paymentPhase: null,
      counterReason: null,
      pausedReason: null,
      lang: "vi",
      selectedPackageId: null,
      people: null,
      repeatEntry: null,
      repeatOffer: null,
      phoneDigits: "",
      zaloConsent: false,
      order: null,
      idleWarning: false,
      consecutiveNetworkFails: 0,
      hubLostSince: null,
      doneReturnAt: null,
      cashReturnAt: null,
      counterReturnAt: null,
      qrExpiredIdleAt: null,
      doneReturnRemainingSec: null,
      zaloSkipped: false,
      nextPausedRetryAt: null,
      renewInFlightUntil: null,
      screenEnteredAt: now,
      lastTouchAt: now,
    },
    effects,
  };
}

function enterPaused(
  state: FlowState,
  now: number,
  reason: PausedReason,
): FlowState {
  return {
    ...state,
    screen: "paused",
    pausedReason: reason,
    paymentPhase: null,
    screenEnteredAt: now,
    nextPausedRetryAt: now + pausedRetrySec * 1000,
  };
}

function screenFromOrder(
  order: Order,
  now: number,
  paymentPhase: PaymentPhase | null,
): { screen: ScreenKind; paymentPhase: PaymentPhase | null; counterReason: CounterReason | null } {
  if (order.ticket) {
    return { screen: "done", paymentPhase: null, counterReason: null };
  }
  switch (order.status) {
    case "awaiting_payment": {
      const expired =
        order.bank && new Date(order.bank.expiresAt).getTime() <= now;
      return {
        screen: "payment",
        paymentPhase: expired ? "4b" : paymentPhase === "4d" ? "4d" : "4a",
        counterReason: null,
      };
    }
    case "awaiting_cash":
      return { screen: "cash", paymentPhase: null, counterReason: null };
    case "paid":
    case "duplicate":
      return { screen: "done", paymentPhase: null, counterReason: null };
    case "paid_late":
      return {
        screen: order.ticket ? "done" : "counter",
        paymentPhase: null,
        counterReason: order.ticket ? null : "paid_late",
      };
    case "wrong_amount":
      return {
        screen: order.ticket ? "done" : "counter",
        paymentPhase: null,
        counterReason: order.ticket ? null : "wrong_amount",
      };
    case "cancelled":
      return { screen: "counter", paymentPhase: null, counterReason: "cancelled" };
    case "expired":
      return { screen: "payment", paymentPhase: "4b", counterReason: null };
    default:
      return { screen: "payment", paymentPhase: paymentPhase ?? "4a", counterReason: null };
  }
}

function onOrderChange(state: FlowState, order: Order, now: number): FlowState {
  const mapped = screenFromOrder(order, now, state.paymentPhase);
  let paymentPhase = mapped.paymentPhase;
  if (mapped.screen === "payment" && state.paymentPhase === "4c-drop") {
    paymentPhase = "4c-drop";
  }
  return {
    ...state,
    order,
    screen: mapped.screen,
    paymentPhase,
    counterReason: mapped.counterReason,
    pausedReason: null,
    screenEnteredAt: now,
    doneReturnAt: mapped.screen === "done" ? now + doneReturnSec * 1000 : null,
    cashReturnAt: mapped.screen === "cash" ? now + cashReturnSec * 1000 : null,
    counterReturnAt:
      mapped.screen === "counter" ? now + counterReturnSec * 1000 : null,
    doneReturnRemainingSec:
      mapped.screen === "done" ? doneReturnSec : state.doneReturnRemainingSec,
  };
}

function enterPayment(
  state: FlowState,
  now: number,
  effects: FlowEffect[],
  method: "bank" | "cash",
): StepResult {
  const online = state.status?.paymentOnline !== false;
  if (method === "bank" && !online) {
    return {
      state: {
        ...state,
        screen: "payment",
        paymentPhase: "4c",
        screenEnteredAt: now,
        order: null,
      },
      effects,
    };
  }
  effects.push({ type: "createOrder", method });
  return {
    state: {
      ...state,
      screen: "payment",
      paymentPhase: "creating",
      screenEnteredAt: now,
    },
    effects,
  };
}

function handleNetworkFail(state: FlowState, now: number): FlowState {
  const fails = state.consecutiveNetworkFails + 1;
  let next = {
    ...state,
    consecutiveNetworkFails: fails,
    hubLostSince: state.hubLostSince ?? now,
  };
  if (fails >= hubLostAfterFails) {
    if (state.screen === "payment" && (state.paymentPhase === "4a" || state.paymentPhase === "4d")) {
      if (next.hubLostSince == null) next = { ...next, hubLostSince: now };
      const graceEnd = (next.hubLostSince ?? now) + hubLostOnPaymentGraceSec * 1000;
      if (now >= graceEnd) {
        return enterPaused(next, now, "hub");
      }
      return { ...next, paymentPhase: "4d" };
    }
    return enterPaused(next, now, "hub");
  }
  return next;
}

function typeRepeatCode(
  state: FlowState,
  event: Extract<
    FlowEvent,
    { type: "repeatOpen" | "repeatClose" | "repeatDigit" | "repeatDelete" | "repeatClear" }
  >,
  effects: FlowEffect[],
): StepResult {
  const fresh: RepeatEntry = { digits: "", checking: false, error: null };
  if (event.type === "repeatOpen") {
    if (state.screen !== "package") return { state, effects };
    return { state: { ...state, repeatEntry: fresh }, effects };
  }
  if (event.type === "repeatClose") return { state: { ...state, repeatEntry: null }, effects };

  const entry = state.repeatEntry;
  if (!entry || entry.checking) return { state, effects };
  if (event.type === "repeatClear") return { state: { ...state, repeatEntry: fresh }, effects };
  if (event.type === "repeatDelete") {
    const digits = entry.digits.slice(0, -1);
    return { state: { ...state, repeatEntry: { ...fresh, digits } }, effects };
  }
  // After a refusal the next digit starts another code.
  const digits = (entry.error ? "" : entry.digits) + event.d;
  const checking = digits.length === TICKET_CODE_LENGTH;
  if (checking) effects.push({ type: "checkRepeatCode", code: digits });
  return { state: { ...state, repeatEntry: { digits, checking, error: null } }, effects };
}

export function step(
  inputState: FlowState,
  event: FlowEvent,
  now: number,
): StepResult {
  const effects: FlowEffect[] = [];
  let state = inputState;

  if (event.type === "touch") {
    state = touch(state, now);
    return { state, effects };
  }

  if (event.type === "tick") {
    state = { ...state };
    const warnAt = idleTimeoutSec * 1000 - idleWarnSec * 1000;
    if (
      (state.screen === "package" || state.screen === "info") &&
      !state.idleWarning &&
      now - state.lastTouchAt >= warnAt
    ) {
      state.idleWarning = true;
    }
    if (
      (state.screen === "package" || state.screen === "info") &&
      now - state.lastTouchAt >= idleTimeoutSec * 1000
    ) {
      if (state.order?.status === "awaiting_payment") {
        effects.push({ type: "leaveOrder" });
      }
      return goIdle(state, now, effects);
    }
    if (state.paymentPhase === "4b") {
      if (!state.qrExpiredIdleAt && now - state.screenEnteredAt >= 0) {
        /* wait for touch; entering 4b sets qrExpiredIdleAt via order update */
      }
      if (
        state.qrExpiredIdleAt &&
        now - state.qrExpiredIdleAt >= qrExpiredReturnSec * 1000
      ) {
        effects.push({ type: "leaveOrder" });
        return goIdle(state, now, effects);
      }
    }
    if (state.doneReturnAt && now >= state.doneReturnAt && state.screen === "done") {
      return goIdle(state, now, effects);
    }
    if (state.cashReturnAt && now >= state.cashReturnAt && state.screen === "cash") {
      if (state.order?.ticket) {
        state = {
          ...state,
          screen: "done",
          paymentPhase: null,
          doneReturnAt: now + doneReturnSec * 1000,
          cashReturnAt: null,
          screenEnteredAt: now,
        };
      } else {
        return goIdle(state, now, effects);
      }
    }
    if (
      state.screen === "payment" &&
      state.paymentPhase === "4a" &&
      state.order?.bank &&
      new Date(state.order.bank.expiresAt).getTime() <= now &&
      !(
        state.renewInFlightUntil != null && now < state.renewInFlightUntil
      )
    ) {
      state = { ...state, paymentPhase: "4b", qrExpiredIdleAt: now };
    }
    if (
      state.screen === "payment" &&
      state.paymentPhase === "4d" &&
      state.hubLostSince != null &&
      now - state.hubLostSince >= hubLostOnPaymentGraceSec * 1000
    ) {
      return {
        state: enterPaused(state, now, "hub"),
        effects,
      };
    }
    if (
      state.screen === "paused" &&
      state.nextPausedRetryAt != null &&
      now >= state.nextPausedRetryAt
    ) {
      effects.push({ type: "runRecovery" });
      state = {
        ...state,
        nextPausedRetryAt: now + pausedRetrySec * 1000,
      };
    }
    return { state, effects };
  }

  if (event.type === "start") {
    state = touch(state, now);
    return {
      state: {
        ...state,
        lang: event.lang,
        screen: "package",
        screenEnteredAt: now,
      },
      effects,
    };
  }

  if (event.type === "setLang") {
    return { state: { ...state, lang: event.lang }, effects };
  }

  if (event.type === "selectPackage") {
    const maxP = pkgMaxPeople(state.catalog, event.packageId);
    let people = state.people;
    if (people != null && people > maxP) people = null;
    return {
      state: { ...touch(state, now), selectedPackageId: event.packageId, people },
      effects,
    };
  }

  if (event.type === "selectPeople") {
    return {
      state: { ...touch(state, now), people: event.n },
      effects,
    };
  }

  if (
    event.type === "repeatOpen" ||
    event.type === "repeatClose" ||
    event.type === "repeatDigit" ||
    event.type === "repeatDelete" ||
    event.type === "repeatClear"
  ) {
    return typeRepeatCode(touch(state, now), event, effects);
  }

  if (event.type === "repeatOffered") {
    if (state.repeatEntry?.digits !== event.code) return { state, effects };
    return {
      state: { ...state, repeatEntry: null, repeatOffer: { ...event.offer, code: event.code } },
      effects,
    };
  }

  if (event.type === "repeatRefused") {
    const entry = { digits: event.code, checking: false, error: event.error };
    if (state.screen === "payment" && state.paymentPhase === "creating") {
      // The code stopped being usable after the offer, so the customer sees the full prices again.
      return {
        state: {
          ...state,
          screen: "package",
          paymentPhase: null,
          screenEnteredAt: now,
          lastTouchAt: now,
          zaloSkipped: false,
          repeatEntry: entry,
          repeatOffer: null,
        },
        effects,
      };
    }
    if (state.repeatEntry?.digits !== event.code) return { state, effects };
    return { state: { ...state, repeatEntry: entry }, effects };
  }

  if (event.type === "continue") {
    state = touch(state, now);
    if (state.screen === "package") {
      if (!state.selectedPackageId || state.people == null) return { state, effects };
      const pkg = selectedPackage(state.catalog, state.selectedPackageId);
      if (!pkg) return { state, effects };
      if (!pkg.digital) {
        return enterPayment(state, now, effects, "bank");
      }
      return {
        state: { ...state, screen: "info", screenEnteredAt: now },
        effects,
      };
    }
    if (state.screen === "info") {
      if (!isValidVnMobile(state.phoneDigits) || !state.zaloConsent) {
        return { state, effects };
      }
      return enterPayment(state, now, effects, "bank");
    }
    return { state, effects };
  }

  if (event.type === "skipZalo") {
    state = touch({ ...state, zaloSkipped: true, zaloConsent: false }, now);
    return enterPayment(state, now, effects, "bank");
  }

  if (event.type === "back") {
    state = touch(state, now);
    if (state.screen === "package") return goIdle(state, now, effects);
    if (state.screen === "info") {
      return {
        state: { ...state, screen: "package", screenEnteredAt: now },
        effects,
      };
    }
    return { state, effects };
  }

  if (event.type === "phoneDigit" || event.type === "phoneDelete" || event.type === "phoneClear") {
    state = touch(state, now);
    if (event.type === "phoneDigit") {
      const digits = (state.phoneDigits + event.d).slice(0, 10);
      return { state: { ...state, phoneDigits: digits }, effects };
    }
    if (event.type === "phoneDelete") {
      return { state: { ...state, phoneDigits: state.phoneDigits.slice(0, -1) }, effects };
    }
    return { state: { ...state, phoneDigits: "" }, effects };
  }

  if (event.type === "toggleConsent") {
    return {
      state: { ...touch(state, now), zaloConsent: !state.zaloConsent },
      effects,
    };
  }

  if (event.type === "payCash") {
    state = touch(state, now);
    if (state.paymentPhase === "4c" && !state.order) {
      return enterPayment(state, now, effects, "cash");
    }
    effects.push({ type: "payCash" });
    return { state, effects };
  }

  if (event.type === "renewQr") {
    state = touch(state, now);
    state = {
      ...state,
      paymentPhase: "4a",
      qrExpiredIdleAt: null,
      renewInFlightUntil: now + 15_000,
      screenEnteredAt: now,
    };
    const storedId = readCurrentOrderId();
    if (storedId && state.order?.id !== storedId) {
      effects.push({ type: "fetchOrder", id: storedId });
    }
    effects.push({ type: "renewOrder" });
    return { state, effects };
  }

  if (event.type === "retryCreate") {
    return enterPayment(touch(state, now), now, effects, "bank");
  }

  if (event.type === "changePackage" || event.type === "toIdle") {
    if (state.order) effects.push({ type: "leaveOrder" });
    if (event.type === "changePackage") {
      return {
        state: {
          ...goIdle(state, now, []).state,
          screen: "package",
          selectedPackageId: state.selectedPackageId,
          people: state.people,
          repeatOffer: state.repeatOffer,
          lang: state.lang,
          screenEnteredAt: now,
        },
        effects: [...effects, { type: "loadCatalog" }],
      };
    }
    return goIdle(state, now, effects);
  }

  if (event.type === "done" || event.type === "stillHere") {
    if (event.type === "stillHere") {
      return { state: touch(state, now), effects };
    }
    return goIdle(touch(state, now), now, effects);
  }

  if (event.type === "catalogLoaded") {
    return { state: { ...state, catalog: event.catalog }, effects };
  }

  if (event.type === "statusLoaded" || event.type === "statusUpdated") {
    const status = event.type === "statusLoaded" ? event.status : event.status;
    let next = { ...state, status };
    if (status.paymentOnline === false && state.screen === "payment") {
      if (state.paymentPhase === "4a" && state.order) {
        next = { ...next, paymentPhase: "4c-drop" };
      } else if (state.paymentPhase === "creating") {
        /* wait for create failure */
      }
    }
    return { state: next, effects };
  }

  if (event.type === "orderCreated") {
    const order = event.order;
    effects.push({ type: "saveOrderId", id: order.id });
    state = onOrderChange({ ...state, order }, order, now);
    if (order.method === "bank" && order.bank) {
      state = { ...state, paymentPhase: "4a" };
    }
    return { state, effects };
  }

  if (event.type === "orderCreateFailed") {
    if (event.kind === "unauthorized") {
      return {
        state: {
          ...state,
          screen: "paused",
          pausedReason: "unauthorized",
          paymentPhase: "createFailed",
          screenEnteredAt: now,
        },
        effects,
      };
    }
    if (event.kind === "paymentOffline") {
      return {
        state: {
          ...state,
          screen: "payment",
          paymentPhase: "4c",
          order: null,
          screenEnteredAt: now,
        },
        effects,
      };
    }
    return {
      state: { ...state, paymentPhase: "createFailed", screen: "payment" },
      effects,
    };
  }

  if (event.type === "orderUpdated") {
    const order = event.order;
    const prevScreen = state.screen;
    const prevPhase = state.paymentPhase;
    state = onOrderChange({ ...state, order }, order, now);
  const bankLive =
      order.bank && new Date(order.bank.expiresAt).getTime() > now;
    if (order.status === "awaiting_payment" && bankLive) {
      state = {
        ...state,
        paymentPhase: "4a",
        qrExpiredIdleAt: null,
        renewInFlightUntil: null,
        screenEnteredAt: now,
      };
    } else if (state.paymentPhase === "4b" && prevScreen === "payment") {
      state = { ...state, qrExpiredIdleAt: state.qrExpiredIdleAt ?? now };
    } else if (
      prevPhase === "4b" &&
      state.paymentPhase === "4a" &&
      bankLive
    ) {
      state = { ...state, qrExpiredIdleAt: null };
    }
    return { state, effects };
  }

  if (event.type === "staffReset") {
    if (state.order?.status === "awaiting_payment") effects.push({ type: "leaveOrder" });
    return goIdle(state, now, effects);
  }

  if (event.type === "streamConnection") {
    return { state: { ...state, streamConnected: event.up }, effects };
  }

  if (event.type === "apiSuccess") {
    return {
      state: {
        ...state,
        consecutiveNetworkFails: 0,
        hubLostSince: null,
        paymentPhase:
          state.paymentPhase === "4d" && state.order ? "4a" : state.paymentPhase,
      },
      effects,
    };
  }

  if (event.type === "apiNetworkError") {
    return {
      state: {
        ...handleNetworkFail(state, now),
        renewInFlightUntil: null,
      },
      effects,
    };
  }

  if (event.type === "apiUnauthorized") {
    return {
      state: enterPaused(state, now, "unauthorized"),
      effects,
    };
  }

  if (event.type === "recoverBegin") {
    effects.push({ type: "runRecovery" });
    return { state, effects };
  }

  if (event.type === "recoverFailed") {
    return {
      state: enterPaused(state, now, "hub"),
      effects,
    };
  }

  if (event.type === "recoverResult") {
    state = {
      ...state,
      catalog: event.catalog,
      status: event.status,
      consecutiveNetworkFails: 0,
      hubLostSince: null,
      nextPausedRetryAt: null,
    };
    const stored = event.storedOrderId;
  if (!stored || !event.order) {
      return goIdle(state, now, effects);
    }
    const order = event.order;
    const tIssue = order.ticket
      ? new Date(order.ticket.issuedAt).getTime()
      : 0;
    if (order.ticket && now - tIssue <= TICKET_RECOVERY_MS) {
      const remaining = Math.max(
        0,
        Math.ceil((TICKET_RECOVERY_MS - (now - tIssue)) / 1000),
      );
      state = onOrderChange({ ...state, order }, order, now);
      state.doneReturnRemainingSec = remaining;
      state.doneReturnAt = now + remaining * 1000;
      return { state, effects };
    }
    if (
      order.status === "awaiting_cash" &&
      now - new Date(order.createdAt).getTime() <= CASH_RECOVERY_MS
    ) {
      state = onOrderChange({ ...state, order }, order, now);
      return { state, effects };
    }
    if (order.status === "awaiting_payment") {
      state = onOrderChange({ ...state, order }, order, now);
      if (
        order.bank &&
        new Date(order.bank.expiresAt).getTime() > now
      ) {
        state = { ...state, paymentPhase: "4a", qrExpiredIdleAt: null };
      }
      return { state, effects };
    }
    effects.push({ type: "clearOrderId" });
    return goIdle({ ...state, order: null }, now, effects);
  }

  return { state, effects };
}

/** Payload to create an order from current state */
export function buildCreateOrderRequest(
  state: FlowState,
  method: "bank" | "cash",
): import("../api/types.ts").CreateOrderRequest | null {
  if (!state.selectedPackageId || state.people == null) return null;
  const pkg = selectedPackage(state.catalog, state.selectedPackageId);
  let zaloPhone: string | null = null;
  let zaloConsent = false;
  if (
    pkg?.digital &&
    !state.zaloSkipped &&
    isValidVnMobile(state.phoneDigits) &&
    state.zaloConsent
  ) {
    zaloPhone = toZaloFormat(state.phoneDigits);
    zaloConsent = true;
  }
  return {
    packageId: state.selectedPackageId,
    people: state.people,
    zaloPhone,
    zaloConsent,
    lang: state.lang,
    method,
    ...(state.repeatOffer ? { repeatCode: state.repeatOffer.code } : {}),
  };
}

export function screenName(state: FlowState): import("../api/types.ts").Screen {
  return state.screen;
}