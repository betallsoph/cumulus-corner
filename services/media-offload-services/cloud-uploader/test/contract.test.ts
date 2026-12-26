import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import Fastify from "fastify";
import * as schemas from "../src/http/schemas.ts";
import { info, newCode } from "./helpers.ts";
import { checkShape, contractPath } from "./shapes.ts";

const read = (file: string) => readFileSync(contractPath(file), "utf8");

const BASES: Record<string, string> = { API: "/api/media/booth", SHOP: "/shop", CLOUD: "" };
/** "put /api/media/booth/sessions/{code}" for each row of the route tables. */
function inMarkdown(md: string): string[] {
  const rows = [...md.matchAll(/^\| `([A-Z]+) \{(API|SHOP|CLOUD)\}([^`]+)`/gm)];
  return rows.map(([, method, base, route]) => `${method!.toLowerCase()} ${BASES[base!]}${route!.split("?")[0]}`).sort();
}
function inOpenApi(yaml: string): string[] {
  const found: string[] = [];
  let at = "";
  for (const line of yaml.slice(yaml.indexOf("\npaths:"), yaml.indexOf("\ncomponents:")).split("\n")) {
    at = /^ {2}(\/.*):$/.exec(line)?.[1] ?? at;
    const method = /^ {4}(get|put|post|delete):$/.exec(line)?.[1];
    if (method) found.push(`${method} ${at}`);
  }
  return found.sort();
}

test("both languages and the OpenAPI file list the same routes", () => {
  const routes = inOpenApi(read("api/media.openapi.yaml"));
  assert.equal(routes.length, 9);
  assert.deepEqual(inMarkdown(read("api/media.md")), routes);
  assert.deepEqual(inMarkdown(read("api/media.en.md")), routes);
});

test("both languages name the same error codes and types, and OpenAPI knows the codes", () => {
  const [vi, en, yaml] = [read("api/media.md"), read("api/media.en.md"), read("api/media.openapi.yaml")];
  const codes = (text: string) => [...new Set([...text.matchAll(/`([a-z]+_[a-z_]+)`/g)].map((m) => m[1]!))].sort();
  assert.deepEqual(codes(vi), codes(en));
  const states = ["waiting_to_upload", "not_connected"];
  for (const code of codes(en)) if (!states.includes(code)) assert.ok(yaml.includes(code), code);
  const types = (text: string) => [...text.matchAll(/^(?:interface \w+ \{|  \w+: [^;]+;|\})/gm)].map((m) => m[0]);
  assert.deepEqual(types(vi), types(en));
});

test("every reference in the OpenAPI file leads somewhere", () => {
  const yaml = read("api/media.openapi.yaml");
  const refs = [...yaml.matchAll(/\$ref: "([^"]+)"/g)].map((m) => m[1]!);
  assert.ok(refs.length > 30);
  for (const ref of refs) {
    const [file, pointer] = ref.split("#/") as [string, string];
    const parts = pointer.split("/");
    if (!file) {
      assert.match(yaml.slice(yaml.indexOf("\ncomponents:")), new RegExp(`^ {4}${parts.at(-1)}:$`, "m"), ref);
      continue;
    }
    const target = path.join(contractPath("api"), file);
    assert.ok(existsSync(target), ref);
    let at = JSON.parse(readFileSync(target, "utf8"));
    for (const part of parts) at = at?.[part];
    assert.ok(at, ref);
  }
});

test("the checks on what a booth sends say the same as the contract", async () => {
  const app = Fastify({ ajv: { customOptions: { coerceTypes: false, removeAdditional: false, useDefaults: false } } });
  app.post("/VisitInfo", { schema: { body: schemas.visitInfo } }, () => "ok");
  app.post("/CompleteVisitRequest", { schema: { body: schemas.completeVisit } }, () => "ok");
  const agrees = async (type: string, body: unknown) => {
    const { statusCode } = await app.inject({ method: "POST", url: `/${type}`, payload: body as object });
    assert.equal(statusCode === 200, checkShape(`media.${type}`, body) === null, JSON.stringify(body));
    return statusCode === 200;
  };
  let good = 0;
  for (const body of [
    info(), info({ sessionId: null }), info({ sessionId: "" }), info({ packageId: "" }), info({ packageId: "x".repeat(101) }),
    info({ digitalIncluded: "yes" }), info({ lang: "ko" }), info({ shotAt: "today" }), info({ code: newCode() }), {},
  ]) if (await agrees("VisitInfo", body)) good++;
  const file = (over: object = {}) => ({ name: "photo-1.jpg", bytes: 5, ...over });
  for (const files of [
    [file()], [], [file({ bytes: 0 })], [file({ bytes: 200 * 1024 * 1024 })], [file({ bytes: 200 * 1024 * 1024 + 1 })],
    [file({ name: "photo-0.jpg" })], [file({ name: "video-99.mp4" })], [file({ extra: 1 })], Array(61).fill(file()), "x",
  ]) if (await agrees("CompleteVisitRequest", { files })) good++;
  assert.equal(good, 5);
  await app.close();
});
