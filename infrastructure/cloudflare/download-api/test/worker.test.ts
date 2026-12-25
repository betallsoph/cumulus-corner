/** Things that only Cloudflare's own runtime can show: bindings, the daily job, the platform's rate limit, the log. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeS3 } from "./fake-s3.ts";
import { assertShape, freshDatabase, newCode, PAGE, putAll, uploads, visit } from "./helpers.ts";
import { startWorker } from "./wrangler.ts";

test("a visit from the first call to the last, in the real runtime", async (t) => {
  const db = await freshDatabase();
  const s3 = new FakeS3();
  s3.pageOrigin = PAGE;
  const worker = await startWorker({ databaseUrl: db.url, storage: await s3.listen(), pageOrigin: PAGE, ports: [24040, 24069] });
  t.after(async () => {
    await worker.stop();
    await s3.close();
    await db.drop();
  });
  const shop = async (method: string, path: string, body?: unknown, key = db.keys.DL01) => {
    const res = await fetch(`${worker.base}/ingest/sessions/${path}`, {
      method,
      headers: { authorization: `Shop ${key}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: (await res.json()) as any };
  };
  const api = `${worker.base}/download/download-sessions`;

  const code = newCode();
  assert.equal((await shop("PUT", code, visit(), db.keys.HN01)).status, 201);
  assert.equal((await shop("PUT", code, visit())).body.error.code, "visit_conflict");

  const mine = newCode();
  await shop("PUT", mine, visit());
  const request = uploads("photo-1.jpg");
  await putAll((await shop("POST", `${mine}/uploads`, request)).body.uploads, request);
  await shop("POST", `${mine}/ready`);
  const res = await fetch(`${api}/${mine}`, { headers: { origin: PAGE } });
  assert.equal(res.headers.get("access-control-allow-origin"), PAGE);
  const session = (await res.json()) as any;
  assertShape("download.DownloadSession", session);
  assert.equal((await fetch(session.files[0].url)).status, 200);

  // The daily job, started by hand the way Cloudflare's docs describe.
  await db.sql("UPDATE media.visits SET expires_at = now() WHERE ready_at IS NOT NULL");
  assert.equal((await fetch(`${worker.base}/cdn-cgi/local/scheduled`)).status, 200);
  assert.deepEqual([...s3.objects.keys()], []);
  assert.equal(((await (await fetch(`${api}/${mine}`)).json()) as any).status, "expired");

  const answers: number[] = [];
  for (let i = 0; i < 40 && answers.at(-1) !== 429; i++) answers.push((await fetch(`${api}/${newCode()}`)).status);
  assert.equal(answers.at(-1), 429, answers.join());

  // wrangler dev prints a line per request; wrangler.jsonc turns the same thing off on Cloudflare.
  const own = worker.log().split("\n").filter((line) => !/ (GET|PUT|POST) \//.test(line)).join("\n");
  assert.ok(own.includes("cleaned expired visits") && !own.includes(mine));
});
