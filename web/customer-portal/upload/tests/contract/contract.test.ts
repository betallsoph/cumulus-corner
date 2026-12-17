import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError, mockApi, type FileSlot, type UploadSession } from "../../src/scripts/api.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const schemasDir = path.join(root, "shared-contracts/schemas");
const contractsDir = path.join(root, "shared-contracts/api");

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats(ajv);

function loadSchema(name: string) {
  return JSON.parse(fs.readFileSync(path.join(schemasDir, name), "utf8"));
}

ajv.addSchema(loadSchema("upload.schema.json"));

const validateSession = ajv.getSchema("upload.schema.json#/$defs/UploadSession")!;
const validateSlot = ajv.getSchema("upload.schema.json#/$defs/FileSlot")!;
const validateCreateBody = ajv.getSchema("upload.schema.json#/$defs/CreateFileRequest")!;
const validate410 = ajv.getSchema("upload.schema.json#/$defs/Gone410Body")!;
const validateComplete = ajv.getSchema("upload.schema.json#/$defs/CompleteFileResponse")!;

function openSession(): UploadSession {
  return {
    boothNumber: 2,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    maxFiles: 3,
    uploaded: 0,
    maxBytes: 15 * 1024 * 1024,
    status: "open",
  };
}

const fakeApiRouteBodies = {
  sessionOpen: openSession(),
  sessionExpired: { status: "expired" } as const,
  sessionClosed: { status: "closed" } as const,
  fileSlot: {
    fileId: "file-test",
    uploadUrl: "https://storage.test/object/file-test",
    method: "PUT" as const,
    headers: { "content-type": "image/jpeg" },
  } satisfies FileSlot,
  complete: { ok: true as const },
};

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

async function flushMockDelays(ms = 400) {
  await vi.advanceTimersByTimeAsync(ms);
}

describe("shared-contracts and mockApi", () => {
  it("CreateFileRequest shape is valid", () => {
    const body = { contentType: "image/jpeg", bytes: 1024 };
    expect(validateCreateBody(body)).toBe(true);
  });

  it.each([
    ["demo", "open"],
    ["expired", "expired"],
    ["closed", "closed"],
  ] as const)("mock getSession token %s", async (token, status) => {
    const api = mockApi();
    const pending = api.getSession(token);
    await flushMockDelays();
    const session = await pending;
    expect(validateSession(session)).toBe(true);
    expect(session.status).toBe(status);
  });

  it("mock invalid token rejects", async () => {
    const api = mockApi();
    const rejectInvalid = expect(api.getSession("invalid")).rejects.toBeInstanceOf(ApiError);
    await flushMockDelays();
    await rejectInvalid;
    const rejectEmpty = expect(api.getSession("")).rejects.toBeInstanceOf(ApiError);
    await flushMockDelays();
    await rejectEmpty;
  });

  it("mock createFile returns FileSlot", async () => {
    const api = mockApi();
    const pending = api.createFile("demo", "image/jpeg", 1000);
    await flushMockDelays(200);
    const slot = await pending;
    expect(validateSlot(slot)).toBe(true);
  });

  it("mock soon expires on createFile after 25s", async () => {
    const api = mockApi();
    const sessionPending = api.getSession("soon");
    await flushMockDelays();
    await sessionPending;
    await vi.advanceTimersByTimeAsync(26_000);
    const createPending = expect(api.createFile("soon", "image/jpeg", 1000)).rejects.toMatchObject({
      kind: "expired",
    });
    await flushMockDelays(200);
    await createPending;
  });

  it("mock completeFile flow increments uploaded", async () => {
    const api = mockApi();
    const s0 = api.getSession("demo");
    await flushMockDelays();
    const before = (await s0).uploaded;
    const done = api.completeFile("demo", "f1");
    await flushMockDelays(200);
    await done;
    const s1 = api.getSession("demo");
    await flushMockDelays();
    const session = await s1;
    expect(validateSession(session)).toBe(true);
    expect(session.uploaded).toBe(before + 1);
  });
});

describe("e2e fake-api routed bodies", () => {
  it("matches upload schemas", () => {
    expect(validateSession(fakeApiRouteBodies.sessionOpen)).toBe(true);
    expect(validate410(fakeApiRouteBodies.sessionExpired)).toBe(true);
    expect(validate410(fakeApiRouteBodies.sessionClosed)).toBe(true);
    expect(validateSlot(fakeApiRouteBodies.fileSlot)).toBe(true);
    expect(validateComplete(fakeApiRouteBodies.complete)).toBe(true);
  });
});

describe("upload.openapi.yaml matches upload.md", () => {
  const openapiPath = path.join(contractsDir, "upload.openapi.yaml");
  const uploadMdPath = path.join(contractsDir, "upload.md");

  it("every operation in both sources and every $ref resolves", () => {
    const yaml = fs.readFileSync(openapiPath, "utf8");
    const md = fs.readFileSync(uploadMdPath, "utf8");
    expect(yaml.startsWith("openapi: 3.1.0\n")).toBe(true);

    const fromMd = [...markdownOperations(md)].sort();
    const fromYaml = [...openapiOperations(yaml)].sort();
    expect(fromYaml, "OpenAPI missing or extra vs upload.md table").toEqual(fromMd);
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