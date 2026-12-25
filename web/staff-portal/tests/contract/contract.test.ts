import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { CHECKLIST_SCENARIOS } from "../../src/api/mock/checklist-store.ts";
import { MOCK_USED_CODE } from "../../src/api/mock/hand-sold.ts";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";
import { ALL_SCENARIOS } from "../../src/api/mock/scenarios.ts";
import { ApiError } from "../../src/api/errors.ts";
import type { Checklist, StaffOrder, StaffStatus, DeviceStatus } from "../../src/api/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const schemasDir = path.join(root, "shared-contracts/schemas");
const contractsDir = path.join(root, "shared-contracts/api");

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats(ajv);

for (const file of [
  "common.schema.json",
  "package.schema.json",
  "pos.schema.json",
  "staff.schema.json",
]) {
  ajv.addSchema(JSON.parse(fs.readFileSync(path.join(schemasDir, file), "utf8")));
}

const validateOrder = ajv.getSchema("staff.schema.json#/$defs/StaffOrder")!;
const validateStatus = ajv.getSchema("staff.schema.json#/$defs/StaffStatus")!;
const validateDevice = ajv.getSchema("staff.schema.json#/$defs/DeviceStatus")!;
const validateHandover = ajv.getSchema("staff.schema.json#/$defs/Handover")!;

function expectNoPinExceptHandover(obj: unknown, pathName = "root"): void {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    for (const item of obj) expectNoPinExceptHandover(item, pathName);
    return;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (k === "pin" && pathName !== "handover") {
      expect.fail(`unexpected pin at ${pathName}.${k}`);
    }
    expectNoPinExceptHandover(v, `${pathName}.${k}`);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("staff mock contract", () => {
  it.each(ALL_SCENARIOS)("scenario %s validates", async (name) => {
    let t = 1_700_000_000_000;
    const api = createMockStaffApi({
      scenario: name,
      now: () => t,
      attachWindowMock: false,
    });

    if (name === "unauthorized") {
      await expect(api.getStatus()).rejects.toBeInstanceOf(ApiError);
      return;
    }

    if (name === "hub-down") {
      await api.getStatus();
      t += 6_000;
      await expect(api.getStatus()).rejects.toBeInstanceOf(ApiError);
      t += 30_000;
      const st = await api.getStatus();
      expect(validateStatus(st)).toBe(true);
      return;
    }

    const st = await api.getStatus();
    expect(validateStatus(st)).toBe(true);
    expectNoPinExceptHandover(st);

    const orders = await api.listOrders();
    for (const o of orders) {
      expect(validateOrder(o)).toBe(true);
      expectNoPinExceptHandover(o);
    }

    const devices = await api.listDevices();
    for (const d of devices) {
      expect(validateDevice(d)).toBe(true);
    }

    api.subscribe({
      onOrder: (o: StaffOrder) => {
        expect(validateOrder(o)).toBe(true);
        expectNoPinExceptHandover(o);
      },
      onStatus: (s: StaffStatus) => expect(validateStatus(s)).toBe(true),
      onDevice: (d: DeviceStatus) => expect(validateDevice(d)).toBe(true),
    });

    if (name === "conflict") {
      await api.openShift({ staffName: "Test", openingAmountVnd: 500_000 });
      const cash = orders.find((o) => o.status === "awaiting_cash");
      if (cash) await expect(api.confirmCash(cash.id)).rejects.toMatchObject({ kind: "conflict" });
    }

    const ticketed = orders.find((o) => o.ticket && o.status === "paid");
    if (ticketed) {
      try {
        const h = await api.revealPin(ticketed.id);
        expect(validateHandover(h)).toBe(true);
      } catch {
        /* seed may not have pin map entry */
      }
    }
  });
});

describe("unmatched payments in the mock", () => {
  type Panel = { addUnmatchedPayment(): void; addPaidOrder(): void };

  it("match the schema and follow the server's rules when handled", async () => {
    const validate = ajv.getSchema("staff.schema.json#/$defs/UnmatchedPayment")!;
    const win: { __staffMock?: Panel } = {};
    vi.stubGlobal("window", win);
    const api = createMockStaffApi({ scenario: "quiet" });
    vi.unstubAllGlobals();
    win.__staffMock!.addPaidOrder();
    win.__staffMock!.addUnmatchedPayment();
    const [payment] = await api.listUnmatchedPayments();
    expect(validate(payment), JSON.stringify(validate.errors)).toBe(true);

    const code = (await api.listOrders()).find((o) => o.id.startsWith("panel-"))!.code;
    await expect(
      api.resolvePayment(payment!.id, { note: "x", orderCode: "D999999" }),
    ).rejects.toMatchObject({ kind: "notFound" });
    const done = await api.resolvePayment(payment!.id, { note: "x", orderCode: code });
    expect(validate(done), JSON.stringify(validate.errors)).toBe(true);
    expect(done.resolvedCode).toBe(code);
    // The order already had its ticket, so this is a second payment for the same order.
    const order = (await api.listOrders()).find((o) => o.code === code)!;
    expect(order).toMatchObject({ status: "duplicate", needsAction: true });
    expect(validateOrder(order)).toBe(true);
    await expect(
      api.resolvePayment(payment!.id, { note: "x", orderCode: null }),
    ).rejects.toMatchObject({ kind: "conflict" });
  });
});

describe("tickets sold by hand in the mock", () => {
  it("match the schema, for cash and by transfer", async () => {
    const validate = ajv.getSchema("staff.schema.json#/$defs/ManualTicketResponse")!;
    const validateOffer = ajv.getSchema("pos.schema.json#/$defs/RepeatOffer")!;
    const api = createMockStaffApi({ scenario: "quiet", attachWindowMock: false });
    await api.openShift({ staffName: "Test", openingAmountVnd: 0 });
    const ask = { packageId: "hoc-sinh", people: 2, note: null, repeatCode: MOCK_USED_CODE };
    for (const method of ["bank", "cash"] as const) {
      expect(validateOffer(await api.repeatOffer(MOCK_USED_CODE))).toBe(true);
      const sold = await api.createManualTicket({ ...ask, method });
      expect(validate(sold), JSON.stringify(validate.errors)).toBe(true);
      expect(sold.handover === null).toBe(method === "bank");
      expect(sold.order.bank != null).toBe(method === "bank");
    }
  });
});

describe("checklists in the mock", () => {
  const check = (name: string, value: unknown) => {
    const validate = ajv.getSchema(`staff.schema.json#/$defs/${name}`)!;
    expect(validate(value), `${name} ${JSON.stringify(validate.errors)}`).toBe(true);
  };
  const open = (checklist: string) =>
    createMockStaffApi({ scenario: "quiet", checklist, attachWindowMock: false });
  const keysOf = (list: Checklist, state: string) =>
    list.items.filter((i) => i.state === state).map((i) => i.key);

  it.each(Object.keys(CHECKLIST_SCENARIOS))("scenario %s matches the schemas", async (name) => {
    const api = open(name);
    check("ChecklistsToday", await api.getChecklists());
    for (const kind of ["opening", "closing"] as const) check("Checklist", await api.getChecklist(kind));
  });

  it("opens with one booth and one printer once the drawer is counted and staff ticked their part", async () => {
    const api = open("ok");
    const first = await api.getChecklist("opening");
    expect(keysOf(first, "todo")).toEqual(["test_print:printer-1", "test_shot:1"]);
    expect(keysOf(first, "problem")).toEqual(["drawer_open"]);
    // The only booth and the only printer cannot have a day off.
    expect(first.items.filter((i) => i.skip)).toEqual([]);
    await expect(api.finishChecklist("opening", "Lan")).rejects.toMatchObject({
      code: "checklist_not_ready",
    });
    await expect(
      api.tickChecklistItem("opening", { key: "drawer_open", done: true }),
    ).rejects.toMatchObject({ kind: "conflict" });

    await api.openShift({ staffName: "Lan", openingAmountVnd: 500_000 });
    await api.tickChecklistItem("opening", { key: "test_print:printer-1", done: true });
    const ticked = await api.tickChecklistItem("opening", { key: "test_shot:1", done: true });
    expect(ticked.ready).toBe(true);
    const done = await api.finishChecklist("opening", "Lan");
    check("Checklist", done);
    expect((await api.getChecklists()).opening).toEqual({
      finishedAt: done.finishedAt,
      finishedBy: "Lan",
    });
    await expect(
      api.tickChecklistItem("opening", { key: "test_shot:1", done: false }),
    ).rejects.toMatchObject({ kind: "conflict" });
    expect((await api.restartChecklist("opening")).ready).toBe(false);
  });

  it("without internet one name lets everything that waits for it pass, with one report", async () => {
    const api = open("offline");
    const reports: unknown[] = [];
    api.subscribe({ onAlert: (a) => reports.push(a) });
    const ask = { key: "internet", staffName: "Lan", note: null };
    const list = await api.skipChecklistItem("opening", ask);
    expect(keysOf(list, "skipped")).toEqual(["internet", "cloud", "bank", "photos_sent"]);
    await api.skipChecklistItem("opening", ask);
    check("StaffAlert", reports[0]);
    expect([reports.length, (await api.listAlerts()).length]).toEqual([1, 1]);
    const back = await api.tickChecklistItem("opening", { key: "internet", done: false });
    expect(keysOf(back, "skipped")).toEqual([]);
  });

  it("booths may rest until only one is left", async () => {
    const api = open("big-shop");
    const rest = (n: number) =>
      api.skipChecklistItem("opening", { key: `test_shot:${n}`, staffName: "Lan", note: null });
    await rest(1);
    await rest(3);
    await expect(rest(2)).rejects.toMatchObject({ kind: "conflict" });
  });
});

describe("staff.openapi.yaml", () => {
  it("matches staff.md operations and resolves refs", () => {
    const yamlText = fs.readFileSync(path.join(contractsDir, "staff.openapi.yaml"), "utf8");
    const md = fs.readFileSync(path.join(contractsDir, "staff.md"), "utf8");
    const doc = parseYaml(yamlText) as { paths?: Record<string, Record<string, unknown>> };

    const norm = (op: string) =>
      op
        .replace(/^get \/orders$/, "get /orders?day=YYYY-MM-DD")
        .replace(/^get \/shifts$/, "get /shifts?day=YYYY-MM-DD")
        .replace(/^get \/alerts$/, "get /alerts?day=YYYY-MM-DD")
        .replace(/^get \/addons$/, "get /addons?day=YYYY-MM-DD")
        .replace(/^get \/unmatched-payments$/, "get /unmatched-payments?day=YYYY-MM-DD");
    const fromMd = [...md.matchAll(/\|\s*`([A-Z]+)\s+\{API\}([^`]+)`/g)].map((m) =>
      norm(`${m[1]!.toLowerCase()} ${m[2]!.trim()}`),
    );
    const fromYaml = Object.entries(doc.paths ?? {}).flatMap(([p, methods]) =>
      Object.keys(methods).map((m) => norm(`${m} ${p}`)),
    );
    fromMd.sort();
    fromYaml.sort();
    expect(fromYaml).toEqual(fromMd);
  });
});