/** The opening and closing checklists of the staff board: shared-contracts/api/staff.md, section 8.5. */
import { reportSkip } from "./alerts.ts";
import { boothNumbers, Checks, within, type CheckName, type ChecklistKind, type Found, type Reason, type SkipReason } from "./checks.ts";
import type { Ctx } from "./context.ts";
import { withTx, type Queryable, type Tx } from "./db.ts";
import { ApiError, invalidState } from "./errors.ts";
import { newId } from "./ids.ts";
import { addMs, atClock, minutes, seconds, workingDay } from "./time.ts";

type State = Found["state"] | "todo" | "skipped";
interface Mark {
  at: Date;
  staffName: string | null;
  note: string | null;
}
interface Item extends Omit<Found, "state"> {
  by: "machine" | "person";
  state: State;
  skip: SkipReason | null;
  mark: Mark | null;
}

export interface Checklist {
  kind: ChecklistKind;
  day: string;
  checkedAt: string;
  items: ReturnType<typeof itemJson>[];
  ready: boolean;
  finishedAt: string | null;
  finishedBy: string | null;
}

interface RunRow {
  id: string;
  kind: ChecklistKind;
  finished_at: Date | null;
  finished_by: string | null;
}
interface ItemRow {
  key: string;
  check_name: CheckName;
  subject: string | null;
  by_whom: Item["by"];
  state: "ok" | "off" | "skipped";
  reason: Reason | null;
  count: number | null;
  at: Date | null;
  skip_reason: SkipReason | null;
  marked_at: Date | null;
  staff_name: string | null;
  note: string | null;
}
type Marks = Map<string, ItemRow>;
interface Looked {
  at: Date;
  found: Found[];
}

/** Ticking comes in quick rounds, and the board has just looked. Older than this it is checked again. */
const LOOK_KEEPS_MS = seconds(10);

/** What may pass without the internet when the shop opens anyway. */
const NEEDS_INTERNET: CheckName[] = ["cloud", "bank", "photos_sent"];

const itemNotFound = () => new ApiError(404, "checklist_item_not_found", "this item is not on the list");

export class Checklists {
  readonly #ctx: Ctx;
  readonly #checks: Checks;
  readonly #looked = new Map<ChecklistKind, Looked>();
  readonly #looking = new Map<ChecklistKind, Promise<Looked>>();

  constructor(ctx: Ctx) {
    this.#ctx = ctx;
    this.#checks = new Checks(ctx);
  }

  /** When each list is due, and whether it is done. */
  async today() {
    const { opensAt, closesAt, closingMinutesBefore, newDayAt } = this.#ctx.settings.checklists;
    const { day } = this.#day();
    const closes = atClock(newDayAt, day, closesAt);
    const done = async (kind: ChecklistKind) => {
      const run = await this.#run(this.#ctx.pool, kind);
      return { finishedAt: run?.finished_at?.toISOString() ?? null, finishedBy: run?.finished_by ?? null };
    };
    const [opening, closing] = await Promise.all([done("opening"), done("closing")]);
    return {
      day,
      opensAt: atClock(newDayAt, day, opensAt).toISOString(),
      closingDueAt: addMs(closes, -minutes(closingMinutesBefore)).toISOString(),
      closesAt: closes.toISOString(),
      opening,
      closing,
    };
  }

  /** Checks everything again, unless the list of today is finished. */
  async get(kind: ChecklistKind): Promise<Checklist> {
    const saved = within(this.#checks.patienceMs, this.#saved(kind)).catch((err: unknown) => {
      // Without its database the list still says what is wrong instead of failing as a whole.
      this.#ctx.log.warn({ err }, "the marks of a checklist cannot be read");
      return { run: null, marks: new Map() as Marks };
    });
    const looked = this.#look(kind);
    const { run, marks } = await saved;
    if (run?.finished_at) return this.#finished(run, marks);
    return this.#json(kind, await looked, marks);
  }

  async tick(kind: ChecklistKind, key: string, done: boolean) {
    return this.#change(kind, key, async (tx, run, item) => {
      if (done && item.by === "machine") throw invalidState("the machine checks this item itself");
      await tx.query("DELETE FROM checklist_items WHERE run_id = $1 AND key = $2", [run.id, key]);
      if (!done) return;
      const mark = { at: this.#ctx.clock(), staffName: null, note: null };
      await this.#save(tx, run.id, 0, { ...item, state: "ok", skip: null, mark });
    });
  }

  async skip(kind: ChecklistKind, key: string, staffName: string, note: string | null) {
    return this.#change(kind, key, async (tx, run, item) => {
      // A second press on a slow evening must not tell the manager twice.
      if (item.state === "skipped") return;
      if (!item.skip) throw invalidState("this item cannot be skipped");
      const mark = { at: this.#ctx.clock(), staffName, note };
      await tx.query("DELETE FROM checklist_items WHERE run_id = $1 AND key = $2", [run.id, key]);
      await this.#save(tx, run.id, 0, { ...item, state: "skipped", mark });
      const { check, subject, skip: reason } = item;
      await reportSkip(this.#ctx, tx, { runId: run.id, checklist: kind, check, subject, reason, staffName, note });
    });
  }

  async finish(kind: ChecklistKind, staffName: string) {
    // Not a look somebody else began: it may have started before the last thing was put right.
    const looked = { at: this.#ctx.clock(), found: await this.#checks.run(kind) };
    this.#looked.set(kind, looked);
    await withTx(this.#ctx.pool, async (tx) => {
      const run = await this.#open(tx, kind);
      const items = this.#items(kind, looked.found, await this.#marks(tx, run.id));
      if (!isReady(items)) throw new ApiError(409, "checklist_not_ready", "some items are not done yet");
      await tx.query("DELETE FROM checklist_items WHERE run_id = $1", [run.id]);
      for (const [position, item] of items.entries()) await this.#save(tx, run.id, position, item);
      await tx.query("UPDATE checklist_runs SET finished_at = $2, finished_by = $3 WHERE id = $1", [
        run.id, this.#ctx.clock(), staffName,
      ]);
      this.#tell(tx);
    });
    return this.get(kind);
  }

  async restart(kind: ChecklistKind) {
    await withTx(this.#ctx.pool, async (tx) => {
      const run = await this.#run(tx, kind);
      if (!run?.finished_at) throw invalidState("this list is not finished");
      await this.#open(tx, kind, true);
      this.#tell(tx);
    });
    return this.get(kind);
  }

  #day() {
    return workingDay(this.#ctx.settings.checklists.newDayAt, this.#ctx.clock());
  }

  /** Two boards asking at once share one look. */
  #look(kind: ChecklistKind): Promise<Looked> {
    const running = this.#looking.get(kind);
    if (running) return running;
    const look = this.#checks
      .run(kind)
      .then((found) => {
        const looked = { at: this.#ctx.clock(), found };
        this.#looked.set(kind, looked);
        return looked;
      })
      .finally(() => this.#looking.delete(kind));
    this.#looking.set(kind, look);
    return look;
  }

  async #change(kind: ChecklistKind, key: string, work: (tx: Tx, run: RunRow, item: Item) => Promise<void>) {
    const last = this.#looked.get(kind);
    const looked = last && this.#ctx.clock() < addMs(last.at, LOOK_KEEPS_MS) ? last : await this.#look(kind);
    const marks = await withTx(this.#ctx.pool, async (tx) => {
      const run = await this.#open(tx, kind);
      const item = this.#items(kind, looked.found, await this.#marks(tx, run.id)).find((i) => i.key === key);
      if (!item) throw itemNotFound();
      await work(tx, run, item);
      this.#tell(tx);
      return this.#marks(tx, run.id);
    });
    return this.#json(kind, looked, marks);
  }

  #tell(tx: Tx): void {
    tx.afterCommit(() =>
      this.#ctx.live.enqueue(async () => this.#ctx.live.toStaff("checklists", await this.today())),
    );
  }

  /** The newest run of today; a finished one stays until somebody begins again. */
  async #run(q: Queryable, kind: ChecklistKind, lock = ""): Promise<RunRow | undefined> {
    const { rows } = await q.query<RunRow>(
      `SELECT * FROM checklist_runs WHERE shop_code = $1 AND kind = $2 AND day = $3
        ORDER BY finished_at IS NULL DESC, started_at DESC LIMIT 1 ${lock}`,
      [this.#ctx.settings.shop.code, kind, this.#day().day],
    );
    return rows[0];
  }

  /** Holds the run of today for one write, and makes it with the first tick. */
  async #open(tx: Tx, kind: ChecklistKind, again = false): Promise<RunRow> {
    const run = again ? undefined : await this.#run(tx, kind, "FOR UPDATE");
    if (run?.finished_at) throw invalidState("this list is finished");
    if (run) return run;
    await tx.query(
      `INSERT INTO checklist_runs (id, shop_code, kind, day, started_at) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (shop_code, kind, day) WHERE finished_at IS NULL DO NOTHING`,
      [newId("chk"), this.#ctx.settings.shop.code, kind, this.#day().day, this.#ctx.clock()],
    );
    return (await this.#run(tx, kind, "FOR UPDATE"))!;
  }

  async #marks(q: Queryable, runId: string): Promise<Marks> {
    const { rows } = await q.query<ItemRow>("SELECT * FROM checklist_items WHERE run_id = $1 ORDER BY position", [runId]);
    return new Map(rows.map((r) => [r.key, r]));
  }

  async #saved(kind: ChecklistKind): Promise<{ run: RunRow | null; marks: Marks }> {
    const run = await this.#run(this.#ctx.pool, kind);
    return run ? { run, marks: await this.#marks(this.#ctx.pool, run.id) } : { run: null, marks: new Map() };
  }

  async #save(tx: Tx, runId: string, position: number, i: Item): Promise<void> {
    await tx.query(
      `INSERT INTO checklist_items (run_id, key, position, check_name, subject, by_whom, state, reason, count, at,
         skip_reason, marked_at, staff_name, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        runId, i.key, position, i.check, i.subject, i.by, i.state, i.reason, i.count, i.at,
        i.skip, i.mark?.at ?? null, i.mark?.staffName ?? null, i.mark?.note ?? null,
      ],
    );
  }

  /** What the machine found, what staff have to do, and what they ticked or skipped, as one list. */
  #items(kind: ChecklistKind, all: Found[], marks: Marks): Item[] {
    const skipped = (key: string) => marks.get(key)?.state === "skipped";
    const printers = all.filter((f) => f.check === "printer" && f.subject !== null);
    const booths = boothNumbers(this.#ctx).map(String);
    const idOf = (key: string) => key.slice(key.indexOf(":") + 1);
    /** Off for the day: at least one other must stay in use, or there is nothing to open with. */
    const printerOut = (id: string) => skipped(`printer:${id}`) || skipped(`test_print:${id}`);
    const boothOut = (id: string) => skipped(`test_shot:${id}`);
    const canRest = (id: string, ids: string[], out: (id: string) => boolean) =>
      ids.some((other) => other !== id && !out(other));

    const skipOf = (check: CheckName, key: string): SkipReason | null => {
      switch (check) {
        case "internet":
        case "bank":
          return "cash_only";
        case "cloud":
          return "send_later";
        case "photos_sent":
          return kind === "opening" ? "send_later" : "tomorrow";
        case "ipad":
          return key === "ipad" ? null : "out_of_use";
        case "printer":
        case "test_print":
          return canRest(idOf(key), printers.map((p) => idOf(p.key)), printerOut) ? "out_of_use" : null;
        case "test_shot":
          return canRest(idOf(key), booths, boothOut) ? "out_of_use" : null;
        default:
          return null;
      }
    };
    const withMark = (item: Omit<Item, "skip" | "mark">, by: ItemRow | undefined): Item => {
      const open = item.state !== "ok" && item.state !== "off";
      const mark = by ? { at: by.marked_at!, staffName: by.staff_name, note: by.note } : null;
      if (!open) return { ...item, skip: null, mark: null };
      if (by?.state === "skipped") {
        // Covered by the skipped internet, an item keeps its own words for what was skipped.
        const skip = by.key === item.key ? by.skip_reason : skipOf(item.check, item.key);
        return { ...item, state: "skipped", skip, mark };
      }
      if (by) return { ...item, state: "ok", skip: null, mark };
      return { ...item, skip: skipOf(item.check, item.key), mark: null };
    };

    const offline = all.some((f) => f.check === "internet" && f.state === "problem") ? marks.get("internet") : undefined;
    const seen = all.map((f) => {
      const covered = NEEDS_INTERNET.includes(f.check) ? offline : undefined;
      return withMark({ ...f, by: "machine" }, marks.get(f.key) ?? covered);
    });

    const todo = (check: CheckName, id?: string, subject: string | null = id ?? null) =>
      withMark(
        {
          key: id === undefined ? check : `${check}:${id}`,
          check, subject, by: "person", state: "todo", reason: null, count: null, at: null,
        },
        marks.get(id === undefined ? check : `${check}:${id}`),
      );
    const work = kind === "opening"
      ? [
          ...printers.filter((p) => !(p.state !== "ok" && skipped(p.key))).map((p) => todo("test_print", idOf(p.key), p.subject)),
          ...booths.map((n) => todo("test_shot", n)),
        ]
      : [...booths.map((n) => todo("clean_booth", n)), todo("switch_off")];
    return [...seen, ...work];
  }

  #json(kind: ChecklistKind, looked: Looked, marks: Marks): Checklist {
    const items = this.#items(kind, looked.found, marks);
    return {
      kind,
      day: this.#day().day,
      checkedAt: looked.at.toISOString(),
      items: items.map(itemJson),
      ready: isReady(items),
      finishedAt: null,
      finishedBy: null,
    };
  }

  #finished(run: RunRow, rows: Marks): Checklist {
    const at = run.finished_at!.toISOString();
    const items = [...rows.values()].map((r) =>
      itemJson({
        key: r.key, check: r.check_name, subject: r.subject, by: r.by_whom, state: r.state, reason: r.reason,
        count: r.count, at: r.at, skip: r.skip_reason,
        mark: r.marked_at ? { at: r.marked_at, staffName: r.staff_name, note: r.note } : null,
      }),
    );
    return { kind: run.kind, day: this.#day().day, checkedAt: at, items, ready: true, finishedAt: at, finishedBy: run.finished_by };
  }
}

const isReady = (items: Item[]) => items.every((i) => i.state === "ok" || i.state === "off" || i.state === "skipped");

const itemJson = (i: Item) => ({
  key: i.key,
  check: i.check,
  subject: i.subject,
  by: i.by,
  state: i.state,
  reason: i.reason,
  count: i.count,
  at: i.at?.toISOString() ?? null,
  skip: i.skip,
  mark: i.mark && { at: i.mark.at.toISOString(), staffName: i.mark.staffName, note: i.mark.note },
});
