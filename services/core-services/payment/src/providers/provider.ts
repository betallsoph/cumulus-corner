import type { IncomingHttpHeaders } from "node:http";
import type { Transfer } from "../bank.ts";

/** One payment provider. Each one signs and shapes its reports in its own way. */
export interface Provider {
  name: string;
  /** Returns the transfers in a report, or throws BadSignature / BadReport. */
  read(headers: IncomingHttpHeaders, body: Buffer): Transfer[];
}

export class BadSignature extends Error {}
export class BadReport extends Error {}
