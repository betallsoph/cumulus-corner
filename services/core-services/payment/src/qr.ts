import type { Ctx } from "./context.ts";
import { nextNumber, type Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { newId } from "./ids.ts";
import type { Provider, QrCode } from "./providers/provider.ts";
import { addMs, seconds } from "./time.ts";

export interface IssuedQr extends QrCode {
  provider: string;
  amountVnd: number;
  keepUntil: Date;
}

/** Makes QR codes with the first provider that works: payOS, then SePay. */
export class QrDesk {
  readonly providers: readonly Provider[];
  /** A provider that failed is left alone for a while, so the next customers do not wait for it. */
  private restingUntil = new Map<string, Date>();

  /** The last time a provider answered us, for the opening checklist. */
  heardAt: Date | null = null;

  constructor(providers: readonly Provider[]) {
    this.providers = providers;
  }

  get isOpen(): boolean {
    return this.providers.length > 0;
  }

  async make(ctx: Ctx, code: string, amountVnd: number, keepUntil: Date): Promise<IssuedQr> {
    const now = ctx.clock();
    const awake = this.providers.filter((p) => (this.restingUntil.get(p.name) ?? now) <= now);
    // When all of them are resting, trying again beats turning the customer away.
    for (const provider of awake.length > 0 ? awake : this.providers) {
      try {
        const qr = await provider.makeQr({ code, amountVnd, number: await requestNumber(ctx), keepUntil });
        this.restingUntil.delete(provider.name);
        // SePay's codes are drawn here, so only an id from the provider proves contact.
        if (qr.providerId) this.heardAt = now;
        return { ...qr, provider: provider.name, amountVnd, keepUntil };
      } catch (err) {
        ctx.log.warn({ err, provider: provider.name }, "no QR code from this provider, trying the next");
        this.restingUntil.set(provider.name, addMs(now, seconds(ctx.settings.bank.restSeconds)));
      }
    }
    throw new ApiError(503, "payment_offline", "no payment provider is working");
  }
}

/**
 * payOS wants a number that was never used in the same account, not even by another shop or by a
 * database that was wiped. The time in milliseconds plus a counter gives 16 digits, below 2^53.
 */
async function requestNumber(ctx: Ctx): Promise<number> {
  const count = await nextNumber(ctx.pool, ctx.settings.shop.code, "payment_request");
  return ctx.clock().getTime() * 1000 + (count % 1000);
}

export function requireBank(ctx: Ctx): void {
  if (!ctx.settings.bank.enabled || !ctx.qr.isOpen) throw new ApiError(503, "payment_offline", "bank payment is off");
}

/** Remembers which order a QR code was made for, in the same write that shows it. */
export async function keepRequest(ctx: Ctx, tx: Tx, target: { orderId: string } | { addonId: string }, qr: IssuedQr) {
  const now = ctx.clock();
  const canAsk = ctx.qr.providers.some((p) => p.name === qr.provider && p.ask);
  await tx.query(
    `INSERT INTO payment_requests (id, shop_code, provider, provider_order, provider_id, order_id, addon_order_id,
       amount_vnd, note, created_at, keep_until, next_ask_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      newId("req"), ctx.settings.shop.code, qr.provider, qr.providerOrder, qr.providerId,
      "orderId" in target ? target.orderId : null, "addonId" in target ? target.addonId : null,
      qr.amountVnd, qr.note, now, qr.keepUntil,
      canAsk ? addMs(now, seconds(ctx.settings.bank.askSeconds)) : null,
    ],
  );
}
