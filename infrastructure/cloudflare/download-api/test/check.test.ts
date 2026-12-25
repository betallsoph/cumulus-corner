import assert from "node:assert/strict";
import { test } from "node:test";
import { readUploads, readVisit } from "../src/check.ts";
import { ajv, uploads, visit } from "./helpers.ts";

const agrees = (type: string, read: (body: unknown) => unknown, body: unknown) => {
  const promised = ajv.getSchema(`media.schema.json#/$defs/${type}`)!(body);
  let accepted = true;
  try {
    read(body);
  } catch {
    accepted = false;
  }
  assert.equal(accepted, promised, JSON.stringify(body));
  return accepted;
};

test("the checks say the same as the contract", () => {
  const visits = [
    visit(), visit({ boothNumber: 0 }), visit({ boothNumber: 1.5 }), visit({ boothNumber: "1" }), visit({ boothNumber: 1001 }),
    visit({ lang: "ko" }), visit({ shotAt: "yesterday" }), visit({ shotAt: "2026-12-25T10:00:00" }), visit({ shotAt: "2026-12-25T10:00:00.5Z" }),
    visit({ shotAt: 5 }), visit({ digitalIncluded: 1 }), visit({ extra: 1 }), {}, null, [], "x",
  ];
  assert.deepEqual(visits.map((v) => agrees("CloudVisit", readVisit, v)).filter(Boolean).length, 2);

  const file = uploads("photo-1.jpg").files[0]!;
  const one = (over: object) => ({ files: [{ ...file, ...over }], zip: { bytes: 5 } });
  const requests = [
    one({}), one({ bytes: 200 * 1024 * 1024 }), one({ bytes: 200 * 1024 * 1024 + 1 }), one({ bytes: 0 }), one({ width: 0 }), one({ height: 1e6 }),
    one({ name: "photo-0.jpg" }), one({ name: "photo-100.jpg" }), one({ name: "../photo-1.jpg" }), one({ name: "photo-1.png" }), one({ name: 7 }),
    one({ kind: "film" }), one({ contentType: "text/html" }), one({ thumb: {} }), one({ preview: { bytes: -1 } }), one({ more: true }),
    { files: [], zip: { bytes: 5 } }, { files: [file] }, { files: [file], zip: null }, { files: {}, zip: { bytes: 5 } },
    { files: Array.from({ length: 61 }, (_, i) => ({ ...file, name: `photo-${i + 1}.jpg` })), zip: { bytes: 5 } },
    { files: Array.from({ length: 60 }, (_, i) => ({ ...file, name: `photo-${i + 1}.jpg` })), zip: { bytes: 5 } },
  ];
  assert.equal(requests.map((r) => agrees("UploadRequest", readUploads, r)).filter(Boolean).length, 3);
});

test("the name decides what a file is, and each name comes once", () => {
  const file = uploads("photo-1.jpg").files[0]!;
  assert.throws(() => readUploads({ files: [{ ...file, kind: "print" }], zip: { bytes: 5 } }), /not what its name says/);
  assert.throws(() => readUploads({ files: [file, file], zip: { bytes: 5 } }), /listed twice/);
});
