import type { FastifyReply, FastifyRequest } from "fastify";
import type { Listener } from "../live.ts";

/** A page that stops reading is cut off instead of filling the memory; it reconnects by itself. */
const MAX_WAITING_BYTES = 1024 * 1024;

export interface Stream extends Listener {
  onClose(job: () => void): void;
  end(): void;
}

/** Opens a live channel: headers go out at once, then a ping keeps the connection alive. */
export function openStream(request: FastifyRequest, reply: FastifyReply, pingSeconds: number): Stream {
  reply.hijack();
  const res = reply.raw;
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    "x-accel-buffering": "no",
  });
  res.flushHeaders();
  const write = (text: string) => {
    if (res.destroyed || res.writableEnded) return;
    res.write(text);
    if (res.writableLength > MAX_WAITING_BYTES) res.destroy();
  };
  const ping = setInterval(() => write(": ping\n\n"), pingSeconds * 1000);
  const jobs: (() => void)[] = [];
  request.raw.socket.setTimeout(0);
  res.on("close", () => {
    clearInterval(ping);
    for (const job of jobs) job();
  });
  return {
    send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
    onClose: (job) => jobs.push(job),
    end: () => res.end(),
  };
}
