import type { Readable } from "node:stream";
import Fastify, { LogController, type FastifyInstance, type FastifyRequest } from "fastify";
import type { Cloud } from "../cloud.ts";
import type { Ctx } from "../context.ts";
import { ApiError, invalidRequest } from "../errors.ts";
import { CODE } from "../files.ts";
import { readOutbox } from "../outbox.ts";
import type { VisitFile, VisitInfo, Visits } from "../visits.ts";
import * as schemas from "./schemas.ts";

type Code = { Params: { code: string } };

const errorBody = (code: string, message: string) => ({ error: { code, message } });

/** Routes for the booths and for the other services of the shop. Only the shop server itself may reach this port. */
export function buildApi(ctx: Ctx, visits: Visits, cloud: Cloud | null): FastifyInstance {
  const app = Fastify({
    loggerInstance: ctx.log,
    bodyLimit: 100_000,
    // A booth that vanished in the middle of a file must not hold its connection forever.
    connectionTimeout: 60_000,
    // Bodies must be right as sent: no "1" quietly becoming 1.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false, useDefaults: false } },
    requestIdHeader: "x-request-id",
    // Request lines hold the customer's code, so there are none.
    logController: new LogController({ disableRequestLogging: true }),
    forceCloseConnections: true,
  }) as unknown as FastifyInstance;

  app.setErrorHandler((err: unknown, request, reply) => {
    if (err instanceof ApiError) return reply.code(err.status).send(errorBody(err.code, err.message));
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status === 413) return reply.code(413).send(errorBody("request_too_large", "the body is too large"));
    if (status >= 400 && status < 500) return reply.code(400).send(errorBody("invalid_request", "the request is not valid"));
    // The booth hung up in the middle of a file. Nobody is there to answer, and it will send the file again.
    if (request.raw.destroyed && !request.raw.complete) {
      request.log.warn("a booth broke off sending a file");
      return reply.code(400).send(errorBody("invalid_request", "the body broke off"));
    }
    request.log.error({ err }, "request failed");
    return reply.code(500).send(errorBody("internal", "something went wrong"));
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(errorBody("route_not_found", "not found")));

  app.get("/healthz", async () => {
    const { rows } = await ctx.pool.query<{ waiting: number }>(
      "SELECT count(*) AS waiting FROM media.visits WHERE completed_at IS NOT NULL AND uploaded_at IS NULL",
    );
    return { ok: true, waiting: rows[0]!.waiting };
  });
  // Counts only, no codes and no names, so it asks for no headers either.
  app.get<{ Querystring: { before?: string } }>("/shop/outbox", { schema: { querystring: schemas.outbox } }, (req) =>
    readOutbox(ctx, cloud, req.query.before ?? null),
  );

  app.register(
    async (r) => {
      r.addHook("onRequest", async (request) => {
        const { "x-device-id": id, "x-shop-id": shop, "x-device-kind": kind } = request.headers;
        if (!id || shop !== ctx.settings.shop.code) {
          throw new ApiError(401, "unauthorized_device", "missing or wrong gateway headers");
        }
        // The gateway checks the kind too, in case a route rule there is ever wrong.
        if (kind !== undefined && kind !== "booth") {
          throw new ApiError(403, "forbidden_route", "this device kind may not call this route");
        }
        booth(request);
        if (!CODE.test((request.params as { code: string }).code)) throw invalidRequest("the code is not valid");
      });
      const booth = (request: FastifyRequest): number => {
        const devices = ctx.settings.boothDevices;
        const id = String(request.headers["x-device-id"]);
        if (!Object.hasOwn(devices, id)) throw new ApiError(403, "unknown_booth", "this device has no booth number in the settings");
        return devices[id]!;
      };

      r.put<Code & { Body: VisitInfo }>("/:code", { schema: { body: schemas.visitInfo } }, async (req, reply) => {
        const { created, state } = await visits.put(booth(req), req.params.code, req.body);
        return reply.code(created ? 201 : 200).send(state);
      });
      r.get<Code>("/:code", (req) => visits.get(booth(req), req.params.code));
      r.post<Code & { Body: { files: VisitFile[] } }>(
        "/:code/complete",
        { schema: { body: schemas.completeVisit } },
        (req) => visits.complete(booth(req), req.params.code, req.body.files),
      );

      r.register(async (files) => {
        // The body goes to the disk piece by piece, never as a whole into memory.
        files.removeAllContentTypeParsers();
        files.addContentTypeParser("*", (_request, body, done) => done(null, body));
        files.put<{ Params: { code: string; name: string }; Body: Readable }>("/:code/files/:name", async (req, reply) => {
          const length = req.headers["content-length"];
          const { created, state } = await visits.putFile(
            booth(req), req.params.code, req.params.name, req.headers["content-type"] ?? "",
            length === undefined ? null : Number(length), req.raw,
          );
          return reply.code(created ? 201 : 200).send(state);
        });
      });
    },
    { prefix: "/booth/sessions" },
  );
  return app;
}
