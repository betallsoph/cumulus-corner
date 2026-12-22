import Fastify, { LogController, type FastifyBaseLogger, type FastifyInstance } from "fastify";
import { receiveTransfers } from "../bank.ts";
import type { Ctx } from "../context.ts";
import { ApiError } from "../errors.ts";
import { BadReport, BadSignature, type Provider } from "../providers/provider.ts";
import { setErrorShape } from "./api.ts";

/** The only door that faces the internet. It listens on its own port and knows one route. */
export function buildWebhooks(ctx: Ctx, providers: Provider[], log: FastifyBaseLogger): FastifyInstance {
  const app = Fastify({
    loggerInstance: log,
    bodyLimit: 256 * 1024,
    logController: new LogController({ disableRequestLogging: true }),
    forceCloseConnections: true,
  }) as unknown as FastifyInstance;
  setErrorShape(app);
  // Signatures cover the exact bytes that were sent, so the body is never parsed before the check.
  app.removeAllContentTypeParsers();
  app.addContentTypeParser("*", { parseAs: "buffer" }, (_request, body, done) => done(null, body));

  app.post<{ Params: { provider: string } }>("/webhooks/:provider", async (request) => {
    const provider = providers.find((p) => p.name === request.params.provider);
    if (!provider) throw new ApiError(404, "route_not_found", "not found");
    const body = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    let transfers;
    try {
      transfers = provider.read(request.headers, body);
    } catch (err) {
      if (err instanceof BadSignature) {
        log.warn({ provider: provider.name }, "bank report with a wrong signature");
        throw new ApiError(401, "invalid_signature", "wrong signature");
      }
      if (err instanceof BadReport) throw new ApiError(400, "invalid_request", err.message);
      throw err;
    }
    // 200 only after everything is stored. Any failure gives 500, and the provider sends it again.
    const fresh = await receiveTransfers(ctx, provider.name, transfers);
    log.info({ provider: provider.name, received: transfers.length, fresh }, "bank report stored");
    return { received: transfers.length, new: fresh };
  });
  return app;
}
