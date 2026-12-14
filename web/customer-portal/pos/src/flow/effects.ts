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
} from "./flow.ts";
import type { FlowState } from "./flow.ts";

export type Dispatch = (event: FlowEvent) => void;

export async function runFlowEffects(
  api: PosApi,
  state: FlowState,
  effects: FlowEffect[],
  dispatch: Dispatch,
): Promise<void> {
  for (const effect of effects) {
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
          if (!state.order) break;
          const order = await api.renew(state.order.id);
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
        dispatch({ type: "recoverFailed" });
        continue;
      }
      if (e instanceof ApiError) {
        if (e.kind === "unauthorized") dispatch({ type: "apiUnauthorized" });
        else if (e.kind === "paymentOffline") {
          dispatch({ type: "orderCreateFailed", kind: "paymentOffline" });
        } else if (e.kind === "invalid") {
          dispatch({ type: "orderCreateFailed", kind: "invalid" });
        } else if (e.kind === "network") {
          dispatch({ type: "apiNetworkError" });
        }
      } else {
        dispatch({ type: "apiNetworkError" });
      }
    }
  }
}