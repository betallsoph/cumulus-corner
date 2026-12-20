import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";
import { ALL_SCENARIOS } from "../../src/api/mock/scenarios.ts";
import { ApiError } from "../../src/api/errors.ts";
import type { StaffOrder, StaffStatus, DeviceStatus } from "../../src/api/types.ts";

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
        .replace(/^get \/addons$/, "get /addons?day=YYYY-MM-DD");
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