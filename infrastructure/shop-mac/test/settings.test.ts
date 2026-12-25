import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { label, parsePrint, renderPlist } from "../src/launchd.ts";
import { filledIn, linkFile, makeSecrets } from "../src/secrets.ts";
import { makeShopSettings, renderConfig } from "../src/settings.ts";
import { scratch, scratchShop } from "./helpers.ts";

const here = path.resolve(import.meta.dirname, "..");
const example = () => JSON.parse(readFileSync(path.join(here, "shop.example.json"), "utf8"));

test("the example is a valid shop.json", () => {
  const s = makeShopSettings(example());
  assert.equal(s.backup.keepPhotoDays, 30);
  assert.equal(s.postgresPort, 5432);
});

test("a mistake in shop.json stops with the name of the line", () => {
  const wrong: [string, unknown, RegExp][] = [
    ["a group nobody knows", { bakcup: {} }, /"bakcup"/],
    ["a key nobody knows", { backup: { keepdays: 3 } }, /"backup\.keepdays"/],
    ["a key the installer owns", { payment: { shop: { code: "X" } } }, /"payment\.shop"/],
    ["a time that does not exist", { backup: { time: "24:10" } }, /backup\.time/],
    ["a path as the disk", { backup: { disk: "../../Users" } }, /backup\.disk/],
    ["no days at all", { backup: { keepPhotoDays: 0 } }, /keepPhotoDays/],
    ["a booth without a number", { booth: { number: "1" } }, /booth\.number/],
    ["a download page without https", { booth: { downloadPage: "http://a.example" } }, /downloadPage/],
    ["not a group", [], /nhóm/],
  ];
  for (const [what, file, message] of wrong) assert.throws(() => makeShopSettings(file), message, what);
});

test("only the gateway listens for other machines, and no settings file holds a key of ours", (t) => {
  const places = scratchShop(t);
  const release = scratch(t);
  cpSync(path.resolve(here, "../../api-gateway/config.example.json"), path.join(release, "gateway.example.json"));
  const booth = { deviceId: "d1", deviceKey: "ccd_secret" };
  const files = renderConfig(places, makeShopSettings(example()), { node: "/n", postgresBin: "/p", ffmpeg: null }, booth, release);
  const open = [...files].filter(([, text]) => /0\.0\.0\.0|"\*|'\*'|\[?::\]?:\d/.test(text)).map(([name]) => name);
  assert.deepEqual(open, ["gateway.json"]);
  assert.ok(![...files.values()].join().includes("ccd_secret"));
  const json = (name: string) => JSON.parse(files.get(name)!);
  assert.deepEqual(json("payment.json").boothDevices, { d1: 1 });
  assert.equal(json("payment.json").bank.account.bin, "970422", "what the shop set goes through");
  assert.equal(json("gateway.json").routes.length, 3, "routes and limits come from the release");
  assert.equal(json("print.json").listen, "127.0.0.1:7004");
  assert.match(files.get("postgres.conf")!, /listen_addresses = '127\.0\.0\.1'/);
});

test("secrets are made once, only for this user, and never replaced", (t) => {
  const places = scratchShop(t);
  makeSecrets(places);
  const read = () => ["database-password", "payment.env", "media.env"].map((name) => readFileSync(places.secret(name), "utf8"));
  assert.equal(statSync(places.secret("database-password")).mode & 0o777, 0o600);
  assert.equal(statSync(places.secrets).mode & 0o777, 0o700);
  assert.ok(read()[0]!.length >= 40);
  writeFileSync(places.secret("payment.env"), "PAYOS_CLIENT_ID=mine\n");
  const before = read();
  makeSecrets(places);
  assert.deepEqual(read(), before);

  const other = scratchShop(t);
  makeSecrets(other);
  assert.notEqual(readFileSync(other.secret("database-password"), "utf8"), before[0]);
});

test("a key counts as filled in only when something stands after the equals sign", (t) => {
  const file = path.join(scratch(t), "a.env");
  writeFileSync(file, "# A=comment\nA=\nB= \nC=\"\"\nD=x\nE='y'\n");
  assert.deepEqual(filledIn(file, ["A", "B", "C", "D", "E", "F"]), ["D", "E"]);
  assert.deepEqual(filledIn(`${file}.none`, ["A"]), []);
});

test("a link gets a file name without Vietnamese letters", (t) => {
  assert.equal(path.basename(linkFile(scratchShop(t), "iPad cửa số 1 / Đà Lạt")), "link-ipad-cua-so-1-da-lat.txt");
});

test("every job gets a complete plist, also in a folder with odd letters", (t) => {
  const release = scratch(t);
  mkdirSync(path.join(release, "shop-mac"));
  cpSync(path.join(here, "launchd"), path.join(release, "shop-mac/launchd"), { recursive: true });
  const places = { base: "/Users/a & b/cumulus-shop" } as Parameters<typeof renderPlist>[0];
  for (const job of ["postgres", "gateway", "backup", "app"] as const) {
    const text = renderPlist(places, release, job);
    assert.ok(text.includes(`<string>${label(job)}</string>`));
    assert.ok(text.includes("/Users/a &amp; b/cumulus-shop/"));
    assert.ok(!text.includes("__"), job);
  }
});

test("launchctl print", () => {
  const text = "gui/501/x = {\n\tactive count = 1\n\tstate = running\n\n\tprogram = /bin/bash\n\truns = 3\n\tpid = 4711\n\tlast exit code = 1\n}\n";
  assert.deepEqual(parsePrint(text), { pid: 4711, runs: 3 });
  assert.deepEqual(parsePrint("x = {\n\tstate = not running\n\truns = 0\n}"), { pid: null, runs: 0 });
});
