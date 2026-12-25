import type { IncomingHttpHeaders } from "node:http";
import type { Transfer } from "../bank.ts";

export interface QrRequest {
  /** The order code, e.g. "DL1-417". */
  code: string;
  amountVnd: number;
  /** A whole number no other request ever had, for providers that want one. */
  number: number;
  /** After this the order no longer waits for the money. */
  keepUntil: Date;
}

export interface QrCode {
  /** The text inside the QR code. */
  payload: string;
  /** What the customer's bank app will show as the note. */
  note: string;
  /** How the provider names this code in its reports, when it does. */
  providerOrder: number | null;
  providerId: string | null;
}

/** A code that was shown and has not brought money yet. */
export interface OpenRequest {
  providerId: string | null;
  createdAt: Date;
}

/** One payment provider. Each one signs and shapes its reports in its own way. */
export interface Provider {
  name: string;
  /** Makes the QR code for one order. Throws when the provider cannot do it now. */
  makeQr(request: QrRequest): Promise<QrCode>;
  /** Returns the transfers in a report, or throws BadSignature / BadReport. */
  read(headers: IncomingHttpHeaders, body: Buffer): Transfer[];
  /** What the provider wants to hear once its report is stored. */
  answer(stored: { received: number; new: number }): object;
  /** Asks for money that came in for these codes, in case a report got lost. */
  ask?(open: OpenRequest[]): Promise<Transfer[]>;
  /**
   * Whether the provider answers right now, asked without changing anything there. False when there is
   * nothing to ask about yet, throws when it is down. `lastId` is its id of the newest code we showed.
   */
  reach(lastId: string | null): Promise<boolean>;
}

export class BadSignature extends Error {}
export class BadReport extends Error {}
/** The provider did not answer, or said no. */
export class ProviderDown extends Error {}
