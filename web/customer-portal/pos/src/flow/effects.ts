import type { PosApi } from "../api/types.ts";
import { ApiError } from "../api/errors.ts";
import { syncServerTime } from "../clock.ts";
import {
  readCurrentOrderId,
  writeCurrentOrderId,
  clearCurrentOrderId,
} from "../storage.ts";
import {
  buildCreateOrderRequest,
  type FlowEffect,
  type FlowEvent,
  type RepeatError,
} from "./flow.ts";
import type { FlowState } from "./flow.ts";

export type Dispatch = (event: FlowEvent) => void;

export type GetFlowState = () => FlowState;

/** The server answered, and the old ticket code brings no discount. */
function repeatErrorOf(e: unknown): RepeatError | null {
  if (!(e instanceof ApiError)) return null;
  if (e.kind === "repeatCodeNotUsable") return "refused";
  return e.kind === "tooManyAttempts" ? "locked" : null;
}

export async function runFlowEffects(
  api: PosApi,
  getState: GetFlowState,
  effects: FlowEffect[],
  dispatch: Dispatch,
): Promise<void> {
  for (const effect of effects) {
    const state = getState();
    try {
      switch (effect.type) {
        case "loadCatalog": {
          const catalog = await api.getCatalog();
          dispatch({ type: "catalogLoaded", catalog });
          break;
        }
        case "fetchStatus": {
          const status = await api.getStatus();
          syncServerTime(status.serverTime);
          dispatch({ type: "statusLoaded", status });
          break;
        }
        case "checkRepeatCode": {
          const offer = await api.repeatOffer(effect.code);
          dispatch({ type: "repeatOffered", code: effect.code, offer });
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "createOrder": {
          const req = buildCreateOrderRequest(state, effect.method);
          if (!req) break;
          const order = await api.createOrder(req);
          dispatch({ type: "orderCreated", order });
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "payCash": {
          if (!state.order) break;
          const order = await api.payCash(state.order.id);
          dispatch({ type: "orderUpdated", order });
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "renewOrder": {
          const orderId = getState().order?.id ?? readCurrentOrderId();
          if (!orderId) break;
          const order = await api.renew(orderId);
          dispatch({ type: "orderUpdated", order });
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "leaveOrder": {
          if (state.order) await api.leave(state.order.id);
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "saveOrderId":
          writeCurrentOrderId(effect.id);
          break;
        case "clearOrderId":
          clearCurrentOrderId();
          break;
        case "fetchOrder": {
          const order = await api.getOrder(effect.id);
          dispatch({ type: "orderUpdated", order });
          dispatch({ type: "apiSuccess" });
          break;
        }
        case "runRecovery": {
          const catalog = await api.getCatalog();
          const status = await api.getStatus();
          syncServerTime(status.serverTime);
          const storedOrderId = readCurrentOrderId();
          let order = null;
          if (storedOrderId) {
            try {
              order = await api.getOrder(storedOrderId);
            } catch (e) {
              if (e instanceof ApiError && e.kind === "notFound") {
                clearCurrentOrderId();
              } else {
                throw e;
              }
            }
          }
          dispatch({
            type: "recoverResult",
            catalog,
            status,
            order,
            storedOrderId,
          });
          dispatch({ type: "apiSuccess" });
          break;
        }
      }
    } catch (e) {
      if (effect.type === "runRecovery") {
        if (e instanceof ApiError && e.kind === "unauthorized") {
          dispatch({ type: "apiUnauthorized" });
        } else {
          dispatch({ type: "recoverFailed" });
        }
        continue;
      }
      const repeatError = repeatErrorOf(e);
      if (repeatError) {
        const code =
          effect.type === "checkRepeatCode" ? effect.code : (state.repeatOffer?.code ?? "");
        dispatch({ type: "repeatRefused", code, error: repeatError });
        dispatch({ type: "apiSuccess" });
        continue;
      }
      if (effect.type === "checkRepeatCode") {
        dispatch({ type: "repeatRefused", code: effect.code, error: "network" });
      }
      if (e instanceof ApiError) {
        if (e.kind === "unauthorized") dispatch({ type: "apiUnauthorized" });
        else if (e.kind === "paymentOffline") {
          dispatch({ type: "orderCreateFailed", kind: "paymentOffline" });
        } else if (e.kind === "invalid") {
          dispatch({ type: "orderCreateFailed", kind: "invalid" });
        } else if (e.kind === "network") {
          if (effect.type === "createOrder") {
            dispatch({ type: "orderCreateFailed", kind: "network" });
          }
          dispatch({ type: "apiNetworkError" });
        } else if (e.kind === "notFound" && effect.type === "renewOrder") {
          clearCurrentOrderId();
          dispatch({ type: "apiNetworkError" });
        }
      } else {
        dispatch({ type: "apiNetworkError" });
      }
    }
  }
}