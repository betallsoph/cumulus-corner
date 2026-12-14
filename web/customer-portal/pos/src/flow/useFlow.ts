import { useCallback, useEffect, useReducer, useRef } from "react";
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

type Action =
  | { type: "event"; event: FlowEvent; now: number }
  | { type: "replace"; state: FlowState };

function reducer(state: FlowState, action: Action): FlowState {
  if (action.type === "replace") return action.state;
  return step(state, action.event, action.now).state;
}

const BUILD = import.meta.env.VITE_POS_BUILD;

/** clock.now() trả Date — flow cần mốc millisecond */
function nowMs(): number {
  return clockNow().getTime();
}

export function useFlow(api: PosApi) {
  const [state, dispatchReducer] = useReducer(reducer, 0, () =>
    initialFlowState(nowMs()),
  );
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const pendingEffects = useRef(
    [] as ReturnType<typeof step>["effects"],
  );

  const dispatch = useCallback((event: FlowEvent) => {
    const now = nowMs();
    const { state: next, effects } = step(stateRef.current, event, now);
    stateRef.current = next;
    dispatchReducer({ type: "replace", state: next });
    if (effects.length) pendingEffects.current.push(...effects);
  }, []);

  const flushEffects = useCallback(async function flushPendingEffects() {
    const batch = pendingEffects.current.splice(0);
    if (!batch.length) return;
    await runFlowEffects(api, stateRef.current, batch, dispatch);
    if (pendingEffects.current.length) await flushPendingEffects();
  }, [api, dispatch]);

  useEffect(() => {
    void flushEffects();
  }, [state, flushEffects]);

  useEffect(() => {
    dispatch({ type: "recoverBegin" });
    const iv = setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => clearInterval(iv);
  }, [dispatch]);

  useEffect(() => {
    const onTouch = () => dispatch({ type: "touch" });
    window.addEventListener("pointerdown", onTouch);
    window.addEventListener("keydown", onTouch);
    return () => {
      window.removeEventListener("pointerdown", onTouch);
      window.removeEventListener("keydown", onTouch);
    };
  }, [dispatch]);

  useEffect(() => {
    const unsub = api.subscribe({
      onOrder: (order: Order) => {
        if (stateRef.current.order?.id === order.id || !stateRef.current.order) {
          dispatch({ type: "orderUpdated", order });
        }
      },
      onStatus: (status) => dispatch({ type: "statusUpdated", status }),
      onCatalog: () => {
        void runFlowEffects(
          api,
          stateRef.current,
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
    return unsub;
  }, [api, dispatch]);

  useEffect(() => {
    const sendHeartbeat = () => {
      void api
        .heartbeat({
          screen: screenName(stateRef.current),
          lang: stateRef.current.lang,
          orderId: stateRef.current.order?.id ?? null,
          build: BUILD,
          at: new Date(nowMs()).toISOString(),
        })
        .catch(() => dispatch({ type: "apiNetworkError" }));
    };
    sendHeartbeat();
    const tick = setInterval(sendHeartbeat, heartbeatSec * 1000);
    return () => clearInterval(tick);
  }, [api, dispatch]);

  useEffect(() => {
    if (state.screen !== "idle") return;
    const ms = catalogRefreshMin * 60 * 1000;
    const id = setInterval(() => {
      void runFlowEffects(
        api,
        stateRef.current,
        [{ type: "loadCatalog" }],
        dispatch,
      );
    }, ms);
    return () => clearInterval(id);
  }, [api, dispatch, state.screen]);

  useEffect(() => {
    if (state.streamConnected) return;
    const statusPoll = setInterval(() => {
      void runFlowEffects(
        api,
        stateRef.current,
        [{ type: "fetchStatus" }],
        dispatch,
      );
    }, statusPollSec * 1000);
    const orderPoll = setInterval(() => {
      const o = stateRef.current.order;
      if (o?.status === "awaiting_payment") {
        void runFlowEffects(
          api,
          stateRef.current,
          [{ type: "fetchOrder", id: o.id }],
          dispatch,
        );
      }
    }, orderPollSec * 1000);
    return () => {
      clearInterval(statusPoll);
      clearInterval(orderPoll);
    };
  }, [api, dispatch, state.streamConnected]);

  return { state, dispatch };
}