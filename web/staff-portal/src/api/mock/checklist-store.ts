import { ApiError } from "../errors.ts";
import type { PrintApi } from "../print.ts";
import type {
  Checklist,
  ChecklistItem,
  ChecklistKind,
  ChecklistReason,
  ChecklistSkipAlert,
  ChecklistSkipReason,
  ChecklistsToday,
  DeviceStatus,
  ShiftState,
} from "../types.ts";

/** What the mock shop looks like to its checklists. The panel changes it while the board runs. */
export interface MockShop {
  booths: number[];
  internet: boolean;
  /** The service that sends the photos answers. */
  uploader: boolean;
  /** Visits whose photos are not in the cloud yet. */
  photosWaiting: number;
  bank: "ok" | "not_connected";
  freeDiskGb: number;
  /** Booths with customers inside. */
  busyBooths: number[];
  /** Set when the mock starts at closing time instead of using the shop's hours. */
  closesInMinutes: number | null;
  openingDoneBy: string | null;
}

/** Opened with `?checklist=<name>`. The first shop has one booth and one printer. */
export const CHECKLIST_SCENARIOS = {
  ok: {},
  offline: { internet: false, photosWaiting: 3 },
  "services-down": { uploader: false },
  "low-disk": { freeDiskGb: 12, bank: "not_connected" },
  "big-shop": { booths: [1, 2, 3] },
  opened: { openingDoneBy: "Lan" },
  closing: { openingDoneBy: "Lan", closesInMinutes: 15 },
  "closing-busy": {
    openingDoneBy: "Lan",
    closesInMinutes: 15,
    booths: [1, 2],
    busyBooths: [2],
    photosWaiting: 2,
  },
} satisfies Record<string, Partial<MockShop>>;

const OPENS_AT = 9;
const CLOSES_AT = 21;
const NEW_DAY_AT = 4;
const CLOSING_MINUTES_BEFORE = 15;
const HOUR_MS = 3_600_000;
const VN_OFFSET_MS = 7 * HOUR_MS;

export interface ChecklistDeps {
  scenario: string;
  shopCode: string;
  now: () => number;
  reportRecipients: string[];
  shift: () => ShiftState;
  devices: () => DeviceStatus[];
  ordersWaiting: () => number;
  /** Null when this shop has no printing. */
  print: () => Promise<Pick<PrintApi, "listPrinters" | "listJobs"> | null>;
  onChecklists: (today: ChecklistsToday) => void;
  onSkipAlert: (alert: ChecklistSkipAlert) => void;
}

interface Run {
  marks: Map<string, ChecklistItem>;
  done: Checklist | null;
}

/** The rules of shared-contracts/api/staff.md, section 8.5, without a server. */
export function createChecklistStore(deps: ChecklistDeps) {
  const scenarios: Record<string, Partial<MockShop>> = CHECKLIST_SCENARIOS;
  const shop: MockShop = {
    booths: [1],
    internet: true,
    uploader: true,
    photosWaiting: 0,
    bank: "ok",
    freeDiskGb: 120,
    busyBooths: [],
    closesInMinutes: null,
    openingDoneBy: null,
    ...scenarios[deps.scenario],
  };
  const startedAt = deps.now();
  const runs = new Map<string, Run>();
  let alertSeq = 0;

  const iso = (ms: number) => new Date(ms).toISOString();
  /** The day begins at 4 in the morning, so closing after midnight still belongs to the evening before. */
  const dayStart = () => {
    const shifted = deps.now() + VN_OFFSET_MS - NEW_DAY_AT * HOUR_MS;
    return shifted - (shifted % (24 * HOUR_MS)) - VN_OFFSET_MS + NEW_DAY_AT * HOUR_MS;
  };
  const day = () => iso(dayStart() + VN_OFFSET_MS).slice(0, 10);
  const runOf = (kind: ChecklistKind): Run => {
    const id = `${kind} ${day()}`;
    if (!runs.has(id)) runs.set(id, { marks: new Map(), done: null });
    return runs.get(id)!;
  };

  const machine = (
    check: ChecklistItem["check"],
    id?: string | number,
    subject?: string,
    more: Partial<ChecklistItem> = {},
  ): ChecklistItem => ({
    key: id === undefined ? check : `${check}:${id}`,
    check,
    subject: subject ?? null,
    by: "machine",
    state: "ok",
    reason: null,
    count: null,
    at: null,
    skip: null,
    mark: null,
    ...more,
  });
  const bad = (reason: ChecklistReason, state: "problem" | "waiting" | "off" = "problem") => ({
    state,
    reason,
  });
  const person = (check: ChecklistItem["check"], id?: string | number, subject?: string) =>
    machine(check, id, subject, { by: "person", state: "todo" });

  const photos = (): ChecklistItem => {
    if (!shop.uploader) return machine("photos_sent", undefined, undefined, bad("no_answer"));
    if (shop.photosWaiting === 0) return machine("photos_sent");
    return machine("photos_sent", undefined, undefined, {
      ...bad("photos_waiting", shop.internet ? "waiting" : "problem"),
      count: shop.photosWaiting,
    });
  };

  const printerItems = async (): Promise<ChecklistItem[]> => {
    const api = await deps.print();
    const printers = await api?.listPrinters();
    if (!printers?.length) return [machine("printer", undefined, undefined, bad("not_connected", "off"))];
    return printers.map((p) => {
      const trouble =
        p.state === "offline"
          ? bad("printer_offline")
          : p.state === "stopped"
            ? bad("printer_stopped")
            : p.paperLow
              ? bad("paper_low")
              : {};
      return machine("printer", p.id, p.name, { count: p.sheetsLeft, ...trouble });
    });
  };

  const opening = async (): Promise<ChecklistItem[]> => {
    const at = iso(deps.now());
    const net = shop.internet ? { at } : bad("no_answer");
    const { shift } = deps.shift();
    const drawer = !shift
      ? bad("shift_not_open")
      : Date.parse(shift.openedAt) < dayStart()
        ? { ...bad("shift_left_open"), at: shift.openedAt }
        : { at: shift.openedAt };
    return [
      machine("database"),
      machine("disk", undefined, undefined, {
        count: shop.freeDiskGb,
        ...(shop.freeDiskGb < 20 ? bad("low_disk") : {}),
      }),
      machine("internet", undefined, undefined, net),
      machine("cloud", undefined, undefined, shop.uploader ? net : bad("no_answer")),
      machine(
        "bank",
        undefined,
        undefined,
        shop.bank === "not_connected" ? bad("not_connected", "off") : net,
      ),
      photos(),
      ...(await printerItems().catch(() => [
        machine("printer", undefined, undefined, bad("no_answer")),
      ])),
      ...deps.devices().map((d) =>
        machine("ipad", d.id, d.name, {
          at: d.lastSeenAt,
          ...(d.online ? {} : bad("ipad_offline")),
        }),
      ),
      machine("drawer_open", undefined, undefined, drawer),
    ];
  };

  const closing = async (): Promise<ChecklistItem[]> => {
    const buying = deps
      .devices()
      .filter((d) => d.online && ["package", "info", "payment", "cash"].includes(d.screen ?? "")).length;
    const orders = deps.ordersWaiting();
    const { shift, lastClosed } = deps.shift();
    const counted = lastClosed?.closedAt && Date.parse(lastClosed.closedAt) >= dayStart();
    const drawer = shift
      ? { ...bad("shift_still_open"), at: shift.openedAt }
      : counted
        ? { at: lastClosed.closedAt }
        : bad("shift_not_counted");
    const prints = async () => {
      const api = await deps.print();
      if (!api) return bad("not_connected", "off");
      const jobs = await api.listJobs();
      const stuck = jobs.filter((j) => j.state === "stuck").length;
      if (stuck > 0) return { ...bad("print_stuck"), count: stuck };
      const left = jobs.filter((j) => j.state === "waiting" || j.state === "printing").length;
      return left > 0 ? { ...bad("prints_waiting", "waiting"), count: left } : {};
    };
    return [
      machine(
        "ticket_sales",
        undefined,
        undefined,
        buying > 0 ? { ...bad("customer_buying", "waiting"), count: buying } : {},
      ),
      ...shop.booths.map((n) =>
        machine(
          "booth_empty",
          n,
          String(n),
          shop.busyBooths.includes(n)
            ? { ...bad("customer_in_booth", "waiting"), at: iso(startedAt - 5 * 60_000) }
            : {},
        ),
      ),
      machine(
        "orders_waiting",
        undefined,
        undefined,
        orders > 0 ? { ...bad("orders_waiting", "waiting"), count: orders } : {},
      ),
      machine(
        "prints_waiting",
        undefined,
        undefined,
        await prints().catch(() => bad("no_answer")),
      ),
      photos(),
      machine("drawer_closed", undefined, undefined, drawer),
    ];
  };

  const idOf = (key: string) => key.slice(key.indexOf(":") + 1);
  const done = (i: ChecklistItem) => i.state === "ok" || i.state === "off" || i.state === "skipped";

  const itemsOf = async (kind: ChecklistKind, marks: Run["marks"]): Promise<ChecklistItem[]> => {
    const seen = await (kind === "opening" ? opening() : closing());
    const skipped = (key: string) => marks.get(key)?.state === "skipped";
    const printers = seen.filter((i) => i.check === "printer" && i.subject);
    const work =
      kind === "opening"
        ? [
            ...printers
              .filter((p) => p.state === "ok" || !skipped(p.key))
              .map((p) => person("test_print", idOf(p.key), p.subject!)),
            ...shop.booths.map((n) => person("test_shot", n, String(n))),
          ]
        : [...shop.booths.map((n) => person("clean_booth", n, String(n))), person("switch_off")];
    const items = [...seen, ...work];

    /** The last booth and the last printer have to work, or there is nothing to open with. */
    const canRest = (key: string, ids: string[], ...checks: string[]) =>
      ids.some((id) => id !== idOf(key) && !checks.some((c) => skipped(`${c}:${id}`)));
    const skipOf = (i: ChecklistItem): ChecklistSkipReason | null => {
      switch (i.check) {
        case "internet":
        case "bank":
          return "cash_only";
        case "cloud":
          return "send_later";
        case "photos_sent":
          return kind === "opening" ? "send_later" : "tomorrow";
        case "ipad":
          return "out_of_use";
        case "printer":
        case "test_print":
          return canRest(i.key, printers.map((p) => idOf(p.key)), "printer", "test_print")
            ? "out_of_use"
            : null;
        case "test_shot":
          return canRest(i.key, shop.booths.map(String), "test_shot") ? "out_of_use" : null;
        default:
          return null;
      }
    };
    const offline = items.some((i) => i.check === "internet" && i.state === "problem");
    return items.map((i) => {
      if (i.state === "ok" || i.state === "off") return i;
      const own = marks.get(i.key);
      // Skipping the internet lets what waits for it pass too.
      const covers = offline && ["cloud", "bank", "photos_sent"].includes(i.check);
      const mark = own ?? (covers ? marks.get("internet") : undefined);
      if (!mark) return { ...i, skip: skipOf(i) };
      if (mark.state === "ok") return { ...i, state: "ok", mark: mark.mark };
      return { ...i, state: "skipped", skip: own ? own.skip : skipOf(i), mark: mark.mark };
    });
  };

  const get = async (kind: ChecklistKind): Promise<Checklist> => {
    const run = runOf(kind);
    if (run.done) return structuredClone(run.done);
    const items = await itemsOf(kind, run.marks);
    return {
      kind,
      day: day(),
      checkedAt: iso(deps.now()),
      items,
      ready: items.every(done),
      finishedAt: null,
      finishedBy: null,
    };
  };

  const today = (): ChecklistsToday => {
    const at = (hour: number) => dayStart() + (hour - NEW_DAY_AT) * HOUR_MS;
    const closes =
      shop.closesInMinutes == null ? at(CLOSES_AT) : startedAt + shop.closesInMinutes * 60_000;
    const state = (kind: ChecklistKind) => {
      const list = runOf(kind).done;
      return { finishedAt: list?.finishedAt ?? null, finishedBy: list?.finishedBy ?? null };
    };
    return {
      day: day(),
      opensAt: iso(at(OPENS_AT)),
      closingDueAt: iso(closes - CLOSING_MINUTES_BEFORE * 60_000),
      closesAt: iso(closes),
      opening: state("opening"),
      closing: state("closing"),
    };
  };

  const refuse = (code: string) => new ApiError("conflict", undefined, code);
  const change = async (
    kind: ChecklistKind,
    key: string,
    work: (run: Run, item: ChecklistItem) => void,
  ) => {
    const run = runOf(kind);
    if (run.done) throw refuse("invalid_state");
    const item = (await itemsOf(kind, run.marks)).find((i) => i.key === key);
    if (!item) throw new ApiError("notFound", undefined, "checklist_item_not_found");
    work(run, item);
    deps.onChecklists(today());
    return get(kind);
  };

  if (shop.openingDoneBy) {
    const at = iso(dayStart() + (OPENS_AT - NEW_DAY_AT) * HOUR_MS - 10 * 60_000);
    runOf("opening").done = {
      kind: "opening",
      day: day(),
      checkedAt: at,
      items: [
        machine("database"),
        machine("disk", undefined, undefined, { count: shop.freeDiskGb }),
        machine("internet", undefined, undefined, { at }),
        machine("printer", "printer-1", "Máy in 1", { count: 20 }),
        machine("drawer_open", undefined, undefined, { at }),
        ...shop.booths.map((n) => ({
          ...person("test_shot", n, String(n)),
          state: "ok" as const,
          mark: { at, staffName: null, note: null },
        })),
      ],
      ready: true,
      finishedAt: at,
      finishedBy: shop.openingDoneBy,
    };
  }

  return {
    shop,
    today,
    get,
    tick: (kind: ChecklistKind, key: string, isTicked: boolean) =>
      change(kind, key, (run, item) => {
        if (isTicked && item.by === "machine") throw refuse("invalid_state");
        run.marks.delete(key);
        if (isTicked) {
          const mark = { at: iso(deps.now()), staffName: null, note: null };
          run.marks.set(key, { ...item, state: "ok", mark });
        }
      }),
    skip: (kind: ChecklistKind, key: string, name: string, note: string | null) => {
      const staffName = name.trim();
      if (!staffName) throw new ApiError("invalid");
      return change(kind, key, (run, item) => {
        if (item.state === "skipped") return;
        if (!item.skip) throw refuse("invalid_state");
        const at = iso(deps.now());
        run.marks.set(key, { ...item, state: "skipped", mark: { at, staffName, note } });
        alertSeq += 1;
        deps.onSkipAlert({
          id: `skip-${alertSeq}`,
          shopCode: deps.shopCode,
          type: "checklist_skip",
          checklist: kind,
          check: item.check,
          subject: item.subject,
          reason: item.skip,
          staffName,
          note,
          recipients: [...deps.reportRecipients],
          createdAt: at,
        });
      });
    },
    async finish(kind: ChecklistKind, name: string) {
      if (!name.trim()) throw new ApiError("invalid");
      const run = runOf(kind);
      if (run.done) throw refuse("invalid_state");
      const list = await get(kind);
      if (!list.ready) throw refuse("checklist_not_ready");
      const at = iso(deps.now());
      run.done = { ...list, checkedAt: at, finishedAt: at, finishedBy: name.trim() };
      deps.onChecklists(today());
      return get(kind);
    },
    async restart(kind: ChecklistKind) {
      const run = runOf(kind);
      if (!run.done) throw refuse("invalid_state");
      run.done = null;
      run.marks.clear();
      deps.onChecklists(today());
      return get(kind);
    },
  };
}
