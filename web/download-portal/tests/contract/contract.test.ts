import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MockApiError,
  getDownloadSession,
  startDownloadUnlock,
  getDownloadUnlockStatus,
} from "../../src/lib/mock.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const schemasDir = path.join(root, "shared-contracts/schemas");
const contractsDir = path.join(root, "shared-contracts/api");

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats(ajv);

function loadSchema(name: string) {
  return JSON.parse(fs.readFileSync(path.join(schemasDir, name), "utf8"));
}

ajv.addSchema(loadSchema("download.schema.json"));

const validateSession = ajv.getSchema("download.schema.json#/$defs/DownloadSession")!;
const validateUnlockPayment = ajv.getSchema("download.schema.json#/$defs/UnlockPayment")!;
const validateUnlockStatus = ajv.getSchema("download.schema.json#/$defs/UnlockStatus")!;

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
    const methodMatch = line.match(/^ {4}(get|post|put|patch|delete|head|options|trace):\s*$/);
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

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2024-06-01T12:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

async function flushMockDelays(ms = 300) {
  await vi.advanceTimersByTimeAsync(ms);
}

describe("shared-contracts and download mock", () => {
  it.each([
    ["ready", "ready"],
    ["locked", "locked"],
    ["expired", "expired"],
    ["processing", "processing"],
  ] as const)("mock getDownloadSession code %s", async (code, status) => {
    const pending = getDownloadSession(code);
    await flushMockDelays();
    const session = await pending;
    expect(validateSession(session)).toBe(true);
    expect(session.status).toBe(status);
  });

  it("mock invalid code rejects", async () => {
    const rejectInvalid = expect(getDownloadSession("invalid")).rejects.toBeInstanceOf(MockApiError);
    await flushMockDelays();
    await rejectInvalid;
  });

  it("mock toomany code rejects", async () => {
    const reject = expect(getDownloadSession("toomany")).rejects.toBeInstanceOf(MockApiError);
    await flushMockDelays();
    await reject;
  });

  it("mock processing becomes ready after 8s", async () => {
    const pending = getDownloadSession("processing");
    await flushMockDelays();
    const first = await pending;
    expect(first.status).toBe("processing");
    await vi.advanceTimersByTimeAsync(8_000);
    const pending2 = getDownloadSession("processing");
    await flushMockDelays();
    const ready = await pending2;
    expect(validateSession(ready)).toBe(true);
    expect(ready.status).toBe("ready");
  });

  it("mock startDownloadUnlock returns UnlockPayment", async () => {
    const pending = startDownloadUnlock("locked");
    await flushMockDelays();
    const payment = await pending;
    expect(validateUnlockPayment(payment)).toBe(true);
  });

  it("mock startDownloadUnlock conflicts when not locked", async () => {
    const pending = expect(startDownloadUnlock("ready")).rejects.toBeInstanceOf(MockApiError);
    await flushMockDelays();
    await pending;
  });

  it("mock unlock status pending then paid after auto-pay", async () => {
    const payPending = startDownloadUnlock("locked");
    await flushMockDelays();
    const payment = await payPending;
    const statusPending = getDownloadUnlockStatus("locked", payment.paymentId);
    await vi.advanceTimersByTimeAsync(120);
    const pending = await statusPending;
    expect(validateUnlockStatus(pending)).toBe(true);
    expect(pending.status).toBe("pending");
    await vi.advanceTimersByTimeAsync(5_000);
    const statusPaid = getDownloadUnlockStatus("locked", payment.paymentId);
    await vi.advanceTimersByTimeAsync(120);
    const paid = await statusPaid;
    expect(validateUnlockStatus(paid)).toBe(true);
    expect(paid.status).toBe("paid");
  });
});

describe("download.openapi.yaml matches download.md and download.en.md", () => {
  const openapiPath = path.join(contractsDir, "download.openapi.yaml");
  const downloadMdPath = path.join(contractsDir, "download.md");
  const downloadEnMdPath = path.join(contractsDir, "download.en.md");

  it("every operation in both sources and every $ref resolves", () => {
    const yaml = fs.readFileSync(openapiPath, "utf8");
    const md = fs.readFileSync(downloadMdPath, "utf8");
    const enMd = fs.readFileSync(downloadEnMdPath, "utf8");
    expect(yaml.startsWith("openapi: 3.1.0\n")).toBe(true);

    const fromMd = [...markdownOperations(md)].sort();
    const fromEn = [...markdownOperations(enMd)].sort();
    const fromYaml = [...openapiOperations(yaml)].sort();
    expect(fromYaml, "OpenAPI missing or extra vs download.md table").toEqual(fromMd);
    expect(fromYaml, "OpenAPI missing or extra vs download.en.md table").toEqual(fromEn);
    expect(fromMd, "download.md and download.en.md route tables differ").toEqual(fromEn);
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