import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createMockPosApi } from "../../src/api/mock/pos-mock.ts";
import {
  ALL_SCENARIOS,
  resolveScenario,
  type ScenarioName,
} from "../../src/api/mock/scenarios.ts";
import type { Order, PosStatus } from "../../src/api/types.ts";
import { ApiError } from "../../src/api/errors.ts";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
);
const schemasDir = path.join(root, "shared-contracts/schemas");
const packagesPath = path.join(root, "shared-contracts/data/packages.json");

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats(ajv);

function loadSchema(name: string) {
  return JSON.parse(fs.readFileSync(path.join(schemasDir, name), "utf8"));
}

for (const file of ["common.schema.json", "package.schema.json", "pos.schema.json"]) {
  ajv.addSchema(loadSchema(file));
}

const validateCatalog = ajv.getSchema("package.schema.json#/$defs/Catalog")!;
const validateOrder = ajv.getSchema("pos.schema.json#/$defs/Order")!;
const validateStatus = ajv.getSchema("pos.schema.json#/$defs/PosStatus")!;

function expectCatalog(data: unknown) {
  expect(validateCatalog(data)).toBe(true);
}

function expectOrder(data: unknown) {
  expect(validateOrder(data)).toBe(true);
}

function expectStatus(data: unknown) {
  expect(validateStatus(data)).toBe(true);
}

async function advanceFake(
  ms: number,
  bumpNow: (n: number) => void,
  api: { getStatus(): Promise<unknown> },
) {
  bumpNow(ms);
  try {
    await api.getStatus();
  } catch (e) {
    if (e instanceof ApiError && (e.kind === "network" || e.kind === "unauthorized")) {
      return;
    }
    throw e;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("shared-contracts and mock server", () => {
  it("packages.json matches Catalog schema", () => {
    const packages = JSON.parse(fs.readFileSync(packagesPath, "utf8"));
    expectCatalog(packages);
  });

  it.each(ALL_SCENARIOS)("scenario %s: responses and events match schema", async (name) => {
    let t = 1_700_000_000_000;
    const bump = (ms = 0) => {
      t += ms;
    };
    const cfg = resolveScenario(name);
    const eventOrders: Order[] = [];
    let lastStatus: PosStatus | null = null;

    const api = createMockPosApi({
      scenario: name,
      now: () => t,
      attachWindowMock: false,
    });

    api.subscribe({
      onOrder: (o) => {
        expectOrder(o);
        eventOrders.push(o);
      },
      onStatus: (s) => {
        expectStatus(s);
        lastStatus = s;
      },
      onCatalog: () => {},
      onReset: () => {},
      onConnection: () => {},
    });

    if (name === "unauthorized") {
      await expect(api.getCatalog()).rejects.toBeInstanceOf(ApiError);
      await expect(api.getStatus()).rejects.toBeInstanceOf(ApiError);
      return;
    }

    if (name === "hub-down") {
      await expect(api.getCatalog()).rejects.toBeInstanceOf(ApiError);
      await advanceFake(31_000, bump, api);
      const catalog = await api.getCatalog();
      expectCatalog(catalog);
      const status = await api.getStatus();
      expectStatus(status);
      return;
    }

    const catalog = await api.getCatalog();
    expectCatalog(catalog);
    const pkgId = catalog.packages[0].id;

    const status0 = await api.getStatus();
    expectStatus(status0);

    if (name === "cash" || name === "cash-late") {
      const cashOrder = await api.createOrder({
        packageId: pkgId,
        people: 2,
        zaloPhone: null,
        zaloConsent: false,
        lang: "vi",
        method: "cash",
      });
      expectOrder(cashOrder);
      expect(eventOrders.some((o) => o.id === cashOrder.id)).toBe(true);
      const wait = cfg.cashConfirmAfterMs ?? 0;
      await advanceFake(wait + 100, bump, api);
      expect(eventOrders.some((o) => o.ticket != null)).toBe(true);
      return;
    }

    if (name === "bank-off") {
      await expect(
        api.createOrder({
          packageId: pkgId,
          people: 1,
          zaloPhone: null,
          zaloConsent: false,
          lang: "vi",
          method: "bank",
        }),
      ).rejects.toMatchObject({ kind: "paymentOffline" });
      const cashOrder = await api.createOrder({
        packageId: pkgId,
        people: 1,
        zaloPhone: null,
        zaloConsent: false,
        lang: "vi",
        method: "cash",
      });
      expectOrder(cashOrder);
      return;
    }

    let created: Order;
    try {
      created = await api.createOrder({
        packageId: pkgId,
        people: 2,
        zaloPhone: null,
        zaloConsent: false,
        lang: "vi",
        method: "bank",
      });
    } catch {
      expect(name).toBe("hub-drop");
      return;
    }
    expectOrder(created);
    expect(eventOrders.some((o) => o.id === created.id)).toBe(true);

    if (cfg.payAfterMs != null) {
      await advanceFake(cfg.payAfterMs + 200, bump, api);
    }
    if (cfg.bankDropAfterMs != null) {
      await advanceFake(cfg.bankDropAfterMs + 100, bump, api);
      expect(lastStatus).not.toBeNull();
      expect(lastStatus!.paymentOnline).toBe(false);
    }
    if (cfg.hubDropAfterMs != null) {
      await advanceFake(cfg.hubDropAfterMs + 100, bump, api);
    }
    if (cfg.staffCancelAfterMs != null) {
      await advanceFake(cfg.staffCancelAfterMs + 100, bump, api);
      expect(eventOrders.some((o) => o.status === "cancelled")).toBe(true);
    }
    if (name === "expire") {
      await advanceFake(cfg.qrLifeMs + 100, bump, api);
    }
    if (name === "duplicate") {
      await advanceFake((cfg.payAfterMs ?? 0) + 5200, bump, api);
      expect(eventOrders.some((o) => o.status === "duplicate")).toBe(true);
    }
    if (name === "stream-down") {
      const conn: boolean[] = [];
      const api2 = createMockPosApi({
        scenario: name,
        now: () => t,
        attachWindowMock: false,
      });
      api2.subscribe({
        onOrder: (o) => expectOrder(o),
        onStatus: (s) => expectStatus(s),
        onCatalog: () => {},
        onReset: () => {},
        onConnection: (up) => conn.push(up),
      });
      expect(conn[0]).toBe(false);
    }
    if (name === "reset") {
      await advanceFake(cfg.staffResetAfterMs! + 100, bump, api);
    }

    for (const o of eventOrders) {
      expectOrder(o);
    }
    if (lastStatus) expectStatus(lastStatus);

    void (name as ScenarioName);
  });
});

describe("pos.openapi.yaml matches pos.md table", () => {
  const contractsDir = path.join(root, "shared-contracts/api");
  const openapiPath = path.join(contractsDir, "pos.openapi.yaml");
  const posMdPath = path.join(contractsDir, "pos.md");

  function markdownOperations(md: string): Set<string> {
    const ops = new Set<string>();
    for (const match of md.matchAll(/\|\s*`([A-Z]+)\s+\{API\}([^`]+)`/g)) {
      ops.add(`${match[1]!.toLowerCase()} ${match[2]!.trim()}`);
    }
    return ops;
  }

  function openapiOperations(yaml: string): Set<string> {
    const ops = new Set<string>();
    const lines = yaml.split(/\r?\n/);
    let inPaths = false;
    let currentPath = "";
    for (const line of lines) {
      if (/^paths:\s*$/.test(line)) {
        inPaths = true;
        continue;
      }
      if (inPaths && /^[^\s#]/.test(line)) break;
      if (!inPaths) continue;
      const pathMatch = line.match(/^ {2}(\/[^:]+):\s*$/);
      if (pathMatch) {
        currentPath = pathMatch[1]!;
        continue;
      }
      const methodMatch = line.match(
        /^ {4}(get|post|put|patch|delete|head|options|trace):\s*$/,
      );
      if (methodMatch && currentPath) ops.add(`${methodMatch[1]} ${currentPath}`);
    }
    return ops;
  }

  function componentRefs(yaml: string): Set<string> {
    const refs = new Set<string>();
    const lines = yaml.split(/\r?\n/);
    let inComponents = false;
    let section = "";
    for (const line of lines) {
      if (/^components:\s*$/.test(line)) {
        inComponents = true;
        continue;
      }
      if (inComponents && /^[^\s#]/.test(line)) break;
      if (!inComponents) continue;
      const sectionMatch = line.match(/^ {2}([A-Za-z0-9]+):\s*$/);
      if (sectionMatch) {
        section = sectionMatch[1]!;
        continue;
      }
      const nameMatch = line.match(/^ {4}([A-Za-z0-9]+):\s*$/);
      if (nameMatch && section) refs.add(`#/components/${section}/${nameMatch[1]}`);
    }
    return refs;
  }

  function decodePointer(segment: string): string {
    return decodeURIComponent(segment.replace(/~1/g, "/").replace(/~0/g, "~"));
  }

  it("every operation in both sources and every $ref resolves", () => {
    const yaml = fs.readFileSync(openapiPath, "utf8");
    const md = fs.readFileSync(posMdPath, "utf8");
    expect(yaml.startsWith("openapi: 3.1.0\n")).toBe(true);

    const fromMd = [...markdownOperations(md)].sort();
    const fromYaml = [...openapiOperations(yaml)].sort();
    expect(fromYaml, "OpenAPI missing or extra vs pos.md table").toEqual(fromMd);
    expect(fromMd.length).toBeGreaterThan(0);

    const local = componentRefs(yaml);
    const refValues = [...yaml.matchAll(/\$ref:\s*"([^"]+)"/g)].map((match) => match[1]!);
    expect(refValues.length).toBeGreaterThan(0);

    for (const ref of refValues) {
      if (ref.startsWith("#/")) {
        expect(local.has(ref), ref).toBe(true);
        continue;
      }
      const hash = ref.indexOf("#");
      const filePart = hash === -1 ? ref : ref.slice(0, hash);
      const pointer = hash === -1 ? "" : ref.slice(hash + 1);
      const abs = path.resolve(contractsDir, filePart);
      expect(fs.existsSync(abs), ref).toBe(true);
      const json = JSON.parse(fs.readFileSync(abs, "utf8")) as unknown;
      let cursor: unknown = json;
      for (const segment of pointer.split("/").filter(Boolean)) {
        const key = decodePointer(segment);
        expect(cursor !== null && typeof cursor === "object" && key in cursor, `${ref} → ${key}`).toBe(
          true,
        );
        cursor = (cursor as Record<string, unknown>)[key];
      }
    }
  });
});