/** What a machine can see before the shop opens and closes: shared-contracts/api/staff.md, section 8.5. */
import { statfs } from "node:fs/promises";
import type { Ctx } from "./context.ts";
import { listDevices, type Screen } from "./devices.ts";
import { shiftState } from "./shifts.ts";
import { addMs, minutes, seconds, workingDay } from "./time.ts";

export type ChecklistKind = "opening" | "closing";
export type CheckName =
  | "database" | "disk" | "internet" | "cloud" | "bank" | "photos_sent"
  | "printer" | "ipad" | "drawer_open" | "test_print" | "test_shot"
  | "ticket_sales" | "booth_empty" | "orders_waiting" | "prints_waiting"
  | "drawer_closed" | "clean_booth" | "switch_off";
export type SkipReason = "tomorrow" | "cash_only" | "send_later" | "out_of_use";
export type Reason =
  | "no_answer" | "not_connected" | "never_used" | "low_disk"
  | "photos_waiting" | "photos_failed" | "booth_sending"
  | "printer_offline" | "printer_stopped" | "paper_low" | "ipad_offline"
  | "shift_not_open" | "shift_left_open" | "shift_not_counted" | "shift_still_open"
  | "customer_buying" | "customer_in_booth" | "orders_waiting" | "prints_waiting" | "print_stuck";

/** What a check found. The words for it are the staff board's business. */
export interface Found {
  key: string;
  check: CheckName;
  subject: string | null;
  state: "ok" | "waiting" | "problem" | "off";
  reason: Reason | null;
  count: number | null;
  at: Date | null;
}

interface Check {
  look: () => Promise<Found[]>;
  /** Shown when nobody answers in time. */
  silent: Found[];
}

const found = (check: CheckName, over: Partial<Found> = {}, id?: string | number): Found => ({
  key: id === undefined ? check : `${check}:${id}`,
  check, subject: null, state: "ok", reason: null, count: null, at: null, ...over,
});
const problem = (check: CheckName, reason: Reason, over: Partial<Found> = {}, id?: string | number) =>
  found(check, { state: "problem", reason, ...over }, id);
const waiting = (check: CheckName, reason: Reason, over: Partial<Found> = {}, id?: string | number) =>
  found(check, { state: "waiting", reason, ...over }, id);
const off = (check: CheckName, reason: Reason, over: Partial<Found> = {}) => found(check, { state: "off", reason, ...over });
const simple = (check: CheckName, look: () => Promise<Found>): Check => ({
  look: async () => [await look()],
  silent: [problem(check, "no_answer")],
});

/** The booths the settings know, in order. One Mac with one booth gives [1]. */
export const boothNumbers = (ctx: Ctx): number[] =>
  [...new Set(Object.values(ctx.settings.boothDevices))].sort((a, b) => a - b);

interface Outbox {
  cloud: "reachable" | "unreachable" | "not_connected";
  lastCloudAnswerAt: string | null;
  waiting: number;
  failed: number;
  receiving: number;
  booths: { boothNumber: number; sessionId: string | null; completedAt: string }[];
}
interface Printer {
  id: string;
  name: string;
  state: "idle" | "printing" | "stopped" | "offline";
  sheetsLeft: number;
  paperLow: boolean;
}

const SELLING: Screen[] = ["package", "info", "payment", "cash"];

export class Checks {
  readonly #ctx: Ctx;
  /** When something outside the shop answered last, so an open list does not ask it every few seconds. */
  readonly #answered = new Map<string, Date>();

  constructor(ctx: Ctx) {
    this.#ctx = ctx;
  }

  /** Longer than one question may take, so a check can still say what it knows. */
  get patienceMs(): number {
    return this.#limitMs + 500;
  }
  get #limitMs(): number {
    return seconds(this.#ctx.settings.checklists.timeoutSeconds);
  }

  /** Looks at everything at once. One service that hangs costs its own item, not the list. */
  async run(kind: ChecklistKind): Promise<Found[]> {
    const checks = kind === "opening" ? this.#opening() : this.#closing();
    const results = await Promise.all(
      checks.map(async ({ look, silent }) => {
        try {
          return await within(this.patienceMs, look());
        } catch (err) {
          this.#ctx.log.warn({ err, check: silent[0]?.check }, "a checklist item got no answer");
          return silent;
        }
      }),
    );
    return results.flat();
  }

  #opening(): Check[] {
    const { settings } = this.#ctx;
    const today = workingDay(settings.checklists.newDayAt, this.#ctx.clock());
    const outbox = once(() => this.#outbox(today.from));
    return [
      simple("database", async () => {
        await this.#ctx.pool.query("SELECT 1");
        return found("database");
      }),
      simple("disk", () => this.#disk()),
      simple("internet", () => this.#internet()),
      simple("cloud", async () => {
        const box = await outbox();
        const at = box?.lastCloudAnswerAt ? new Date(box.lastCloudAnswerAt) : null;
        if (!box || box.cloud === "not_connected") return off("cloud", "not_connected");
        return box.cloud === "reachable" ? found("cloud", { at }) : problem("cloud", "no_answer", { at });
      }),
      simple("bank", () => this.#bank()),
      simple("photos_sent", async () => photos(await outbox())),
      { look: () => this.#printers(), silent: [problem("printer", "no_answer")] },
      { look: () => this.#ipads(), silent: [problem("ipad", "no_answer")] },
      simple("drawer_open", async () => {
        const { shift } = await shiftState(this.#ctx);
        if (!shift) return problem("drawer_open", "shift_not_open");
        const at = new Date(shift.openedAt);
        return at < today.from ? problem("drawer_open", "shift_left_open", { at }) : found("drawer_open", { at });
      }),
    ];
  }

  #closing(): Check[] {
    const outbox = once(() => this.#outbox(null));
    const booths = boothNumbers(this.#ctx);
    return [
      simple("ticket_sales", async () => {
        const busy = (await listDevices(this.#ctx)).filter((d) => d.online && d.screen && SELLING.includes(d.screen));
        return busy.length > 0 ? waiting("ticket_sales", "customer_buying", { count: busy.length }) : found("ticket_sales");
      }),
      {
        look: () => this.#boothsEmpty(booths, outbox),
        silent: booths.map((n) => problem("booth_empty", "no_answer", { subject: String(n) }, n)),
      },
      simple("orders_waiting", async () => {
        const { rows } = await this.#ctx.pool.query<{ count: number }>(
          `SELECT (SELECT count(*) FROM orders WHERE shop_code = $1 AND status IN ('awaiting_payment', 'awaiting_cash'))
                + (SELECT count(*) FROM addon_orders WHERE shop_code = $1 AND status IN ('awaiting_payment', 'awaiting_cash'))
               AS count`,
          [this.#ctx.settings.shop.code],
        );
        const { count } = rows[0]!;
        return count > 0 ? waiting("orders_waiting", "orders_waiting", { count }) : found("orders_waiting");
      }),
      simple("prints_waiting", () => this.#prints()),
      simple("photos_sent", async () => photos(await outbox(), true)),
      simple("drawer_closed", async () => {
        const { shift, lastClosed } = await shiftState(this.#ctx);
        if (shift) return problem("drawer_closed", "shift_still_open", { at: new Date(shift.openedAt) });
        const at = lastClosed?.closedAt ? new Date(lastClosed.closedAt) : null;
        const counted = at !== null && at >= workingDay(this.#ctx.settings.checklists.newDayAt, this.#ctx.clock()).from;
        return counted ? found("drawer_closed", { at }) : problem("drawer_closed", "shift_not_counted", { at });
      }),
    ];
  }

  async #disk(): Promise<Found> {
    const { diskPath, minFreeDiskGb } = this.#ctx.settings.checklists;
    const disk = await statfs(diskPath ?? process.cwd());
    const count = Math.floor((disk.bavail * disk.bsize) / 1e9);
    return count < minFreeDiskGb ? problem("disk", "low_disk", { count }) : found("disk", { count });
  }

  async #internet(): Promise<Found> {
    let at = this.#fresh("internet");
    if (!at) {
      // Any of them will do: one address may have its own trouble.
      await Promise.any(this.#ctx.settings.checklists.internetUrls.map((url) => this.#ask(url)));
      at = this.#heard("internet");
    }
    return found("internet", { at });
  }

  async #bank(): Promise<Found> {
    const { qr, settings } = this.#ctx;
    if (!settings.bank.enabled || !qr.isOpen) return off("bank", "not_connected");
    const fresh = this.#fresh("bank");
    if (fresh) return found("bank", { at: fresh });
    const answers = qr.providers.map(async (p) => within(this.#limitMs, p.reach(await this.#lastCode(p.name))));
    // One of them is enough: when payOS is away, SePay takes over.
    const reached = Promise.any(answers.map(async (a) => (await a) || Promise.reject(new Error("nothing to ask"))));
    if (await reached.catch(() => false)) {
      qr.heardAt = this.#heard("bank");
      return found("bank", { at: qr.heardAt });
    }
    const down = (await Promise.allSettled(answers)).some((a) => a.status === "rejected");
    return down ? problem("bank", "no_answer", { at: await this.#lastBankContact() }) : off("bank", "never_used");
  }

  /** The provider's id of the newest QR code: the one thing we can ask about without changing anything. */
  async #lastCode(provider: string): Promise<string | null> {
    const { rows } = await this.#ctx.pool.query<{ provider_id: string }>(
      `SELECT provider_id FROM payment_requests
        WHERE shop_code = $1 AND provider = $2 AND provider_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`,
      [this.#ctx.settings.shop.code, provider],
    );
    return rows[0]?.provider_id ?? null;
  }

  /** A report of money or a code the provider made is contact too, also before the last restart. */
  async #lastBankContact(): Promise<Date | null> {
    const { rows } = await this.#ctx.pool.query<{ at: Date | null }>(
      `SELECT greatest((SELECT max(received_at) FROM bank_transfers WHERE shop_code = $1),
                       (SELECT max(created_at) FROM payment_requests WHERE shop_code = $1 AND provider_id IS NOT NULL)) AS at`,
      [this.#ctx.settings.shop.code],
    );
    const saved = rows[0]!.at;
    const { heardAt } = this.#ctx.qr;
    return heardAt && (!saved || heardAt > saved) ? heardAt : saved;
  }

  /** Null when this shop has no uploader. */
  async #outbox(before: Date | null): Promise<Outbox | null> {
    const base = this.#ctx.settings.services.media;
    if (!base) return null;
    const query = before ? `?before=${encodeURIComponent(before.toISOString())}` : "";
    return (await (await this.#ask(`${base}/shop/outbox${query}`)).json()) as Outbox;
  }

  async #printers(): Promise<Found[]> {
    if (!this.#ctx.settings.services.print) return [off("printer", "not_connected")];
    const { printers } = await this.#askPrint<{ printers: Printer[] }>("/staff/printers");
    if (printers.length === 0) return [off("printer", "not_connected")];
    return printers.map(({ id, name, state, sheetsLeft, paperLow }) => {
      const over = { subject: name, count: sheetsLeft };
      if (state === "offline") return problem("printer", "printer_offline", over, id);
      if (state === "stopped") return problem("printer", "printer_stopped", over, id);
      return paperLow ? problem("printer", "paper_low", over, id) : found("printer", over, id);
    });
  }

  async #prints(): Promise<Found> {
    if (!this.#ctx.settings.services.print) return off("prints_waiting", "not_connected");
    const { jobs } = await this.#askPrint<{ jobs: { state: string }[] }>("/staff/jobs");
    const stuck = jobs.filter((j) => j.state === "stuck").length;
    if (stuck > 0) return problem("prints_waiting", "print_stuck", { count: stuck });
    const left = jobs.filter((j) => j.state === "waiting" || j.state === "printing").length;
    return left > 0 ? waiting("prints_waiting", "prints_waiting", { count: left }) : found("prints_waiting");
  }

  /** Only iPads with a name in the settings: a visitor's old one must not hold the opening up. */
  async #ipads(): Promise<Found[]> {
    const seen = new Map((await listDevices(this.#ctx)).map((d) => [d.id, d]));
    return Object.entries(this.#ctx.settings.deviceNames).map(([id, subject]) => {
      const d = seen.get(id);
      const at = d?.lastSeenAt ? new Date(d.lastSeenAt) : null;
      return d?.online ? found("ipad", { subject, at }, id) : problem("ipad", "ipad_offline", { subject, at }, id);
    });
  }

  /**
   * A booth never says that it is empty. What tells is its last ticket: the customers are out once the
   * booth has sent that visit completely, or at the latest when the time of the package is well over.
   */
  async #boothsEmpty(booths: number[], outbox: () => Promise<Outbox | null>): Promise<Found[]> {
    const { pool, settings, catalog, clock } = this.#ctx;
    const [{ rows }, box] = await Promise.all([
      pool.query<{ id: string; booth_number: number; started_at: Date; package_id: string }>(
        `SELECT DISTINCT ON (s.booth_number) s.id, s.booth_number, s.started_at, o.package_id
           FROM photo_sessions s JOIN tickets t ON t.id = s.ticket_id JOIN orders o ON o.id = t.order_id
          WHERE s.shop_code = $1 ORDER BY s.booth_number, s.started_at DESC`,
        [settings.shop.code],
      ),
      outbox().catch(() => null),
    ]);
    const lengths = new Map(catalog.packages.packages.map((p) => [p.id, (p.minutes as { total: number }).total]));
    const longest = Math.max(...lengths.values());
    return booths.map((n) => {
      const subject = String(n);
      const last = rows.find((r) => r.booth_number === n);
      const sent = box?.booths.find((b) => b.boothNumber === n)?.sessionId;
      if (!last || last.id === sent) return found("booth_empty", { subject }, n);
      const most = (lengths.get(last.package_id) ?? longest) + settings.checklists.boothExtraMinutes;
      if (addMs(last.started_at, minutes(most)) <= clock()) return found("booth_empty", { subject }, n);
      return waiting("booth_empty", "customer_in_booth", { subject, at: last.started_at }, n);
    });
  }

  /** The last answer from outside the shop, while it is young enough to trust. */
  #fresh(name: string): Date | null {
    const { clock, settings } = this.#ctx;
    const at = this.#answered.get(name);
    return at && clock() < addMs(at, seconds(settings.checklists.outsideKeepSeconds)) ? at : null;
  }
  #heard(name: string): Date {
    const at = this.#ctx.clock();
    this.#answered.set(name, at);
    return at;
  }

  async #ask(url: string, headers: Record<string, string> = {}): Promise<Response> {
    const signal = AbortSignal.timeout(this.#limitMs);
    const res = await fetch(url, { headers, signal });
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
    return res;
  }

  /** The same headers the gateway sends for the staff board. */
  async #askPrint<T>(path: string): Promise<T> {
    const { services, shop } = this.#ctx.settings;
    const headers = { "x-device-id": "payment", "x-device-kind": "staff-pc", "x-shop-id": shop.code };
    return (await (await this.#ask(services.print + path, headers)).json()) as T;
  }
}

/** `tonight` also waits for booths that are still handing over their files. */
function photos(box: Outbox | null, tonight = false): Found {
  if (!box) return off("photos_sent", "not_connected");
  const { cloud, waiting: count, failed, receiving } = box;
  if (cloud === "not_connected") return off("photos_sent", "not_connected", { count });
  if (failed > 0) return problem("photos_sent", "photos_failed", { count: failed });
  if (count > 0) return (cloud === "reachable" ? waiting : problem)("photos_sent", "photos_waiting", { count });
  if (tonight && receiving > 0) return waiting("photos_sent", "booth_sending", { count: receiving });
  return found("photos_sent");
}

/** Two items may need the same answer. */
function once<T>(ask: () => Promise<T>): () => Promise<T> {
  let answer: Promise<T> | undefined;
  return () => (answer ??= ask());
}

/** Also ends the wait for things that cannot be cancelled, like a database that hangs. */
export function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
