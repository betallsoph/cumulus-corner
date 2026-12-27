import Fastify, { LogController, type FastifyBaseLogger, type FastifyInstance, type FastifyRequest } from "fastify";
import * as addons from "../addons.ts";
import { listAlerts } from "../alerts.ts";
import * as bank from "../bank.ts";
import type { Backup } from "../backup.ts";
import type { Checklists } from "../checklists.ts";
import type { ChecklistKind } from "../checks.ts";
import type { Ctx } from "../context.ts";
import * as devices from "../devices.ts";
import { ApiError } from "../errors.ts";
import * as orders from "../orders.ts";
import { reopenTicket } from "../reopen.ts";
import { repeatOffer } from "../repeat.ts";
import * as shifts from "../shifts.ts";
import * as tickets from "../tickets.ts";
import { shopDay } from "../time.ts";
import * as schemas from "./schemas.ts";
import { openStream, type Stream } from "./sse.ts";

type Id = { Params: { id: string } };
type Kind = { Params: { kind: ChecklistKind } };
type Day = { Querystring: { day?: string } };

/** Device kinds of the gateway, checked here again in case a route rule there is ever wrong. */
const KIND: Record<string, string> = { pos: "pos-ipad", staff: "staff-pc", booth: "booth" };

export function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** The same error shape everywhere. Unknown errors never show their details to the caller. */
export function setErrorShape(app: FastifyInstance<any, any, any, any>): void {
  app.setErrorHandler((err: unknown, request, reply) => {
    if (err instanceof ApiError) {
      if (err.retryAfterSec !== null) reply.header("retry-after", String(err.retryAfterSec));
      return reply.code(err.status).send(errorBody(err.code, err.message));
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return reply.code(status).send(errorBody("invalid_request", "the request is not valid"));
    }
    request.log.error({ err }, "request failed");
    return reply.code(500).send(errorBody("internal", "something went wrong"));
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(errorBody("route_not_found", "not found")));
}

export interface ApiDeps {
  ctx: Ctx;
  watch: devices.DeviceWatch;
  backup: Backup | null;
  checklists: Checklists;
  log: FastifyBaseLogger;
}

/** Routes for the ticket page, the staff board and the booths. Only the gateway may reach this port. */
export function buildApi({ ctx, watch, backup, checklists, log }: ApiDeps): FastifyInstance {
  const app = Fastify({
    loggerInstance: log,
    bodyLimit: 1024 * 1024,
    // Bodies must be right as sent: no "39000" quietly becoming 39000.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false, useDefaults: false } },
    requestIdHeader: "x-request-id",
    // Heartbeats and polling would drown everything else in the log.
    logController: new LogController({ disableRequestLogging: true }),
    forceCloseConnections: true,
  }) as unknown as FastifyInstance;
  setErrorShape(app);
  // Buttons on the pages send no body, sometimes still with a JSON content type.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
    if (body === "") return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(new ApiError(400, "invalid_request", "bad json"), undefined);
    }
  });

  const deviceId = (request: FastifyRequest) => String(request.headers["x-device-id"]);
  const today = (day: string | undefined) => (day ? day : shopDay(ctx.clock()));
  const body = (schema: object) => ({ schema: { body: schema } });

  const streams = new Set<Stream>();
  const open = (request: FastifyRequest, reply: Parameters<typeof openStream>[1]) => {
    const stream = openStream(request, reply, ctx.settings.times.pingSeconds);
    streams.add(stream);
    stream.onClose(() => streams.delete(stream));
    return stream;
  };
  app.addHook("preClose", async () => {
    for (const s of streams) s.end();
  });

  const status = () => ({
    queue: null,
    paymentOnline: ctx.settings.bank.enabled && ctx.qr.isOpen,
    serverTime: ctx.clock().toISOString(),
  });
  const staffStatus = () => ({ ...status(), shop: { code: ctx.settings.shop.code, name: ctx.settings.shop.name } });

  app.get("/healthz", async () => {
    await ctx.pool.query("SELECT 1");
    return { ok: true };
  });

  const group = (prefix: "pos" | "staff" | "booth", routes: (r: FastifyInstance) => void) =>
    app.register(
      async (r) => {
        r.addHook("onRequest", async (request) => {
          const { "x-device-id": id, "x-shop-id": shop, "x-device-kind": kind } = request.headers;
          if (!id || shop !== ctx.settings.shop.code) {
            throw new ApiError(401, "unauthorized_device", "missing or wrong gateway headers");
          }
          if (kind !== undefined && kind !== KIND[prefix]) {
            throw new ApiError(403, "forbidden_route", "this device kind may not call this route");
          }
        });
        routes(r);
      },
      { prefix: `/${prefix}` },
    );

  group("pos", (r) => {
    r.get("/catalog", async () => ctx.catalog.packages);
    r.get("/status", async () => status());
    r.post<{ Body: orders.CreateOrder }>("/orders", body(schemas.createOrder), async (req, reply) =>
      reply.code(201).send(await orders.createOrder(ctx, deviceId(req), req.body)),
    );
    r.post<{ Body: { code: string } }>("/repeat-offers", body(schemas.repeatOffer), (req) =>
      repeatOffer(ctx, deviceId(req), req.body.code),
    );
    r.get<Id>("/orders/:id", (req) => orders.getPosOrder(ctx, deviceId(req), req.params.id));
    r.post<Id>("/orders/:id/cash", (req) => orders.switchToCash(ctx, deviceId(req), req.params.id));
    r.post<Id>("/orders/:id/renew", (req) => orders.renewOrder(ctx, deviceId(req), req.params.id));
    r.post<Id>("/orders/:id/leave", async (req, reply) => {
      await orders.leaveOrder(ctx, deviceId(req), req.params.id);
      return reply.code(204).send();
    });
    r.post<{ Body: devices.Heartbeat }>("/device/heartbeat", body(schemas.heartbeat), async (req, reply) => {
      await devices.recordHeartbeat(ctx, watch, deviceId(req), req.body);
      return reply.code(204).send();
    });
    r.get("/events", async (req, reply) => {
      const id = deviceId(req);
      const pending = await devices.isResetPending(ctx, id);
      const stream = open(req, reply);
      stream.onClose(ctx.live.addPos(id, stream));
      stream.send("status", status());
      if (pending) stream.send("reset", { reason: "staff" });
    });
  });

  group("staff", (r) => {
    r.get("/status", async () => staffStatus());
    r.get("/catalog", async () => ctx.catalog.packages);
    r.get<Day>("/orders", async (req) => ({ orders: await orders.listOrders(ctx, today(req.query.day)) }));
    r.get<Id>("/orders/:id", (req) => orders.getStaffOrder(ctx, req.params.id));
    r.post<Id>("/orders/:id/confirm-cash", (req) => orders.confirmCash(ctx, req.params.id));
    r.post<Id & { Body: { note: string } }>("/orders/:id/issue-ticket", body(schemas.note), (req) =>
      orders.issueTicketByStaff(ctx, req.params.id, req.body.note),
    );
    r.post<Id & { Body: { note: string } }>("/orders/:id/resolve", body(schemas.note), (req) =>
      orders.resolveOrder(ctx, req.params.id, req.body.note),
    );
    r.post<Id & { Body: { note: string } }>("/orders/:id/cancel", body(schemas.note), (req) =>
      orders.cancelOrder(ctx, req.params.id, req.body.note),
    );
    r.post<Id & { Body: { note: string } }>("/orders/:id/reopen-ticket", body(schemas.note), (req) =>
      reopenTicket(ctx, req.params.id, req.body.note),
    );
    r.post<Id>("/orders/:id/reveal-pin", (req) => orders.revealPin(ctx, req.params.id));
    r.post<{ Body: { code: string } }>("/repeat-offers", body(schemas.repeatOffer), (req) =>
      repeatOffer(ctx, deviceId(req), req.body.code),
    );
    r.post<{ Body: orders.ManualTicket }>("/tickets", body(schemas.manualTicket), async (req, reply) =>
      reply.code(201).send(await orders.manualTicket(ctx, deviceId(req), req.body)),
    );
    r.get("/shift", () => shifts.shiftState(ctx));
    r.post<{ Body: { staffName: string; openingAmountVnd: number } }>(
      "/shift/open",
      body(schemas.openShift),
      async (req, reply) =>
        reply.code(201).send(await shifts.openShift(ctx, req.body.staffName.trim(), req.body.openingAmountVnd)),
    );
    r.post<{ Body: { countedAmountVnd: number; note: string | null } }>(
      "/shift/close",
      body(schemas.closeShift),
      async (req) => {
        const result = await shifts.closeShift(ctx, req.body.countedAmountVnd, req.body.note);
        backup?.start();
        return result;
      },
    );
    r.get<Day>("/shifts", async (req) => ({ shifts: await shifts.listShifts(ctx, today(req.query.day)) }));
    r.get<Day>("/alerts", async (req) => ({ alerts: await listAlerts(ctx, today(req.query.day)) }));
    r.get<Day>("/addons", async (req) => ({ orders: await addons.listAddons(ctx, today(req.query.day)) }));
    r.post<Id>("/addons/:id/confirm-cash", (req) => addons.confirmAddonCash(ctx, req.params.id));
    r.post<Id>("/addons/:id/show-qr", (req) => addons.showAddonQr(ctx, req.params.id));
    r.post<Id & { Body: { reason: string } }>("/addons/:id/cancel", body(schemas.cancelAddon), (req) =>
      addons.cancelAddon(ctx, req.params.id, req.body.reason.trim()),
    );
    r.get<Day>("/unmatched-payments", async (req) => ({ payments: await bank.listUnmatched(ctx, today(req.query.day)) }));
    r.post<Id & { Body: { note: string; orderCode: string | null } }>(
      "/unmatched-payments/:id/resolve",
      body(schemas.resolvePayment),
      (req) => bank.resolveUnmatched(ctx, req.params.id, req.body.note.trim(), req.body.orderCode),
    );
    const list = (schema?: object) => ({ schema: { params: schemas.checklistKind, ...(schema ? { body: schema } : {}) } });
    r.get("/checklists", () => checklists.today());
    r.get<Kind>("/checklists/:kind", list(), (req) => checklists.get(req.params.kind));
    r.post<Kind & { Body: { key: string; done: boolean } }>("/checklists/:kind/tick", list(schemas.tickItem), (req) =>
      checklists.tick(req.params.kind, req.body.key, req.body.done),
    );
    r.post<Kind & { Body: { key: string; staffName: string; note: string | null } }>(
      "/checklists/:kind/skip",
      list(schemas.skipItem),
      (req) => checklists.skip(req.params.kind, req.body.key, req.body.staffName.trim(), req.body.note?.trim() || null),
    );
    r.post<Kind & { Body: { staffName: string } }>("/checklists/:kind/finish", list(schemas.finishChecklist), (req) =>
      checklists.finish(req.params.kind, req.body.staffName.trim()),
    );
    r.post<Kind>("/checklists/:kind/restart", list(), (req) => checklists.restart(req.params.kind));
    r.get("/devices", async () => ({ devices: await devices.listDevices(ctx) }));
    r.post<Id>("/devices/:id/reset", async (req, reply) => {
      await devices.resetDevice(ctx, watch, req.params.id);
      return reply.code(204).send();
    });
    r.get("/events", async (req, reply) => {
      const stream = open(req, reply);
      // Joins first and says hello through the same queue, so nothing falls between the two.
      stream.onClose(ctx.live.addStaff(stream));
      stream.send("status", staffStatus());
      ctx.live.enqueue(async () => {
        stream.send("shift", await shifts.shiftState(ctx));
        stream.send("checklists", await checklists.today());
        for (const d of await devices.listDevices(ctx)) stream.send("device", d);
        for (const lock of await tickets.activeBoothLocks(ctx)) stream.send("booth_lock", lock);
      });
    });
  });

  group("booth", (r) => {
    r.get("/catalog", async (req) => {
      addons.boothNumber(ctx, deviceId(req));
      return ctx.catalog.addons;
    });
    r.post<{ Body: addons.CreateAddon }>("/addons", body(schemas.createAddon), async (req, reply) =>
      reply.code(201).send(await addons.createAddon(ctx, deviceId(req), req.body)),
    );
    r.get<Id>("/addons/:id", (req) => addons.getAddon(ctx, deviceId(req), req.params.id));
    r.post<{ Body: { code: string } }>("/tickets/redeem", body(schemas.redeemTicket), (req) => {
      const id = deviceId(req);
      return tickets.redeemTicket(ctx, id, addons.boothNumber(ctx, id), req.body.code);
    });
    r.get<Id>("/sessions/:id", async (req) => {
      const id = deviceId(req);
      addons.boothNumber(ctx, id);
      return tickets.sessionState(ctx, id, req.params.id);
    });
  });

  return app;
}
