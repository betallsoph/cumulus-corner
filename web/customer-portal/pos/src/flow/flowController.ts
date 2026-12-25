import type { Order, PosApi } from "../api/types.ts";
import {
  catalogRefreshMin,
  heartbeatSec,
  orderPollSec,
  statusPollSec,
} from "../config.ts";
import { now as clockNow } from "../clock.ts";
import {
  initialFlowState,
  screenName,
  step,
  type FlowEvent,
  type FlowState,
} from "./flow.ts";
import { runFlowEffects } from "./effects.ts";

const BUILD = import.meta.env.VITE_POS_BUILD;

function nowMs(): number {
  return clockNow().getTime();
}

export type FlowListener = (state: FlowState) => void;

/** Flow state machine — former useFlow hook, framework-agnostic. */
export class FlowController {
  #api: PosApi;
  #state: FlowState;
  #listeners = new Set<FlowListener>();
  #pendingEffects: ReturnType<typeof step>["effects"] = [];
  #destroyed = false;
  #cleanups: Array<() => void> = [];

  constructor(api: PosApi) {
    this.#api = api;
    this.#state = initialFlowState(nowMs());
    this.#bind();
  }

  get state(): FlowState {
    return this.#state;
  }

  subscribe(listener: FlowListener): () => void {
    listener(this.#state);
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  dispatch(event: FlowEvent): void {
    if (this.#destroyed) return;
    const now = nowMs();
    const { state: next, effects } = step(this.#state, event, now);
    this.#state = next;
    this.#emit();
    if (effects.length) this.#pendingEffects.push(...effects);
    void this.#flushEffects();
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    for (const fn of this.#cleanups) fn();
    this.#cleanups.length = 0;
    this.#listeners.clear();
  }

  #emit(): void {
    const s = this.#state;
    for (const l of this.#listeners) l(s);
  }

  async #flushEffects(): Promise<void> {
    const batch = this.#pendingEffects.splice(0);
    if (!batch.length) return;
    await runFlowEffects(
      this.#api,
      () => this.#state,
      batch,
      (event) => this.dispatch(event),
    );
    if (this.#pendingEffects.length) await this.#flushEffects();
  }

  #addCleanup(fn: () => void): void {
    this.#cleanups.push(fn);
  }

  #bind(): void {
    const dispatch = (event: FlowEvent) => this.dispatch(event);

    this.dispatch({ type: "recoverBegin" });
    const tickIv = setInterval(() => dispatch({ type: "tick" }), 1000);
    this.#addCleanup(() => clearInterval(tickIv));

    const onTouch = () => dispatch({ type: "touch" });
    window.addEventListener("pointerdown", onTouch);
    window.addEventListener("keydown", onTouch);
    this.#addCleanup(() => {
      window.removeEventListener("pointerdown", onTouch);
      window.removeEventListener("keydown", onTouch);
    });

    const unsub = this.#api.subscribe({
      onOrder: (order: Order) => {
        // The channel also carries earlier orders of this iPad, such as one that just expired.
        if (order.id !== this.#state.order?.id) return;
        dispatch({ type: "orderUpdated", order });
      },
      onStatus: (status) => dispatch({ type: "statusUpdated", status }),
      onCatalog: () => {
        void runFlowEffects(
          this.#api,
          () => this.#state,
          [{ type: "loadCatalog" }],
          dispatch,
        );
      },
      onReset: () => dispatch({ type: "staffReset" }),
      onConnection: (up) => {
        dispatch({ type: "streamConnection", up });
        if (up) dispatch({ type: "recoverBegin" });
      },
    });
    this.#addCleanup(unsub);

    const sendHeartbeat = () => {
      void this.#api
        .heartbeat({
          screen: screenName(this.#state),
          lang: this.#state.lang,
          orderId: this.#state.order?.id ?? null,
          build: BUILD,
          at: new Date(nowMs()).toISOString(),
        })
        .catch(() => dispatch({ type: "apiNetworkError" }));
    };
    sendHeartbeat();
    const hbIv = setInterval(sendHeartbeat, heartbeatSec * 1000);
    this.#addCleanup(() => clearInterval(hbIv));

    let catalogIv: ReturnType<typeof setInterval> | undefined;
    let lastScreen = this.#state.screen;
    const syncCatalogPoll = (screen: FlowState["screen"]) => {
      if (catalogIv != null) {
        clearInterval(catalogIv);
        catalogIv = undefined;
      }
      if (screen !== "idle") return;
      const ms = catalogRefreshMin * 60 * 1000;
      catalogIv = setInterval(() => {
        void runFlowEffects(
          this.#api,
          () => this.#state,
          [{ type: "loadCatalog" }],
          dispatch,
        );
      }, ms);
    };
    syncCatalogPoll(lastScreen);
    this.subscribe((s) => {
      if (s.screen === lastScreen) return;
      lastScreen = s.screen;
      syncCatalogPoll(s.screen);
    });
    this.#addCleanup(() => {
      if (catalogIv != null) clearInterval(catalogIv);
    });

    let statusPoll: ReturnType<typeof setInterval> | undefined;
    let orderPoll: ReturnType<typeof setInterval> | undefined;
    let lastStreamConnected = this.#state.streamConnected;
    const syncFallbackPoll = (streamConnected: boolean) => {
      if (statusPoll != null) clearInterval(statusPoll);
      if (orderPoll != null) clearInterval(orderPoll);
      statusPoll = undefined;
      orderPoll = undefined;
      if (streamConnected) return;
      statusPoll = setInterval(() => {
        void runFlowEffects(
          this.#api,
          () => this.#state,
          [{ type: "fetchStatus" }],
          dispatch,
        );
      }, statusPollSec * 1000);
      orderPoll = setInterval(() => {
        const o = this.#state.order;
        if (o?.status === "awaiting_payment") {
          void runFlowEffects(
            this.#api,
            () => this.#state,
            [{ type: "fetchOrder", id: o.id }],
            dispatch,
          );
        }
      }, orderPollSec * 1000);
    };
    syncFallbackPoll(lastStreamConnected);
    this.subscribe((s) => {
      if (s.streamConnected === lastStreamConnected) return;
      lastStreamConnected = s.streamConnected;
      syncFallbackPoll(s.streamConnected);
    });
    this.#addCleanup(() => {
      if (statusPoll != null) clearInterval(statusPoll);
      if (orderPoll != null) clearInterval(orderPoll);
    });

    this.subscribe(() => {
      void this.#flushEffects();
    });
  }
}