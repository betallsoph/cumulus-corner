/**
 * The whole life of a shop's Mac, in a home folder made for it: install, a dead service, a power cut, a backup to
 * another disk, an update that fails, one that works, going back, losing everything, restoring.
 *
 *   node test/whole-shop.ts <first release>.tar.gz <second release>.tar.gz
 *
 * On a Mac it uses the real launchd and a disk image as the outer disk. On Linux `fake-launchctl` stands in, and a
 * folder of another file system. Takes the ports 8080, 7001 to 7004 and 5432, so nothing else may use them.
 * The booth app may be in the second release: it comes with the update and goes with the way back.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import net from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const mac = process.platform === "darwin";
const [first, second] = process.argv.slice(2).map((file) => path.resolve(file));
if (!first || !second) throw new Error("two releases are needed");

// Short, because the path of a socket may have 103 characters at most.
const home = realpathSync(mkdtempSync("/tmp/cumulus-"));
const shop = path.join(home, "cumulus-shop");
const visits = path.join(home, "Library/Containers/com.theCumulusBrand.CumulusCorner/Data/Library/Application Support/Sessions");
const env: Record<string, string> = { ...(process.env as Record<string, string>), HOME: home, CUMULUS_HEALTHY_SECONDS: "40" };
delete env.CUMULUS_SHOP;
const undo: (() => void)[] = [];
const DISK = "CumulusBackup";

const sh = (program: string, args: string[], input?: string) => {
  const done = spawnSync(program, args, { env, encoding: "utf8", input });
  return { code: done.status ?? 127, out: `${done.stdout}${done.stderr}${done.error ?? ""}` };
};
const ok = (program: string, args: string[]) => {
  const done = sh(program, args);
  assert.equal(done.code, 0, `${program} ${args.join(" ")}\n${done.out}`);
  return done.out;
};

let step = "";
const started = Date.now();
const now = (text: string) => {
  step = text;
  console.log(`\n== ${Math.round((Date.now() - started) / 1000)}s  ${text}`);
};
async function until<T>(what: string, seconds: number, ask: () => T | Promise<T>): Promise<NonNullable<T>> {
  for (let i = 0; i < seconds * 4; i++) {
    const answer = await ask();
    if (answer) return answer;
    await sleep(250);
  }
  throw new Error(`waited ${seconds} s for: ${what}`);
}

let attached: string | null = null;
function plugIn(): void {
  if (mac) {
    const image = path.join(home, "outer.dmg");
    if (!existsSync(image)) ok("hdiutil", ["create", "-size", "300m", "-fs", "APFS", "-volname", DISK, image]);
    attached = ok("hdiutil", ["attach", "-nobrowse", image]).match(/^\/dev\/disk\d+/m)![0];
  } else {
    attached = path.join(home, "volumes", DISK);
    symlinkSync(mkdtempSync("/dev/shm/cumulus-"), attached);
    undo.push(() => rmSync(realpathSync(path.join(home, "volumes", DISK)), { recursive: true, force: true }));
  }
}
const outer = path.join(mac ? "/Volumes" : path.join(home, "volumes"), DISK);

if (!mac) {
  const found = (name: string) => spawnSync("which", [name], { encoding: "utf8" }).stdout.trim();
  mkdirSync(path.join(home, "volumes"));
  mkdirSync(path.join(home, "bin"));
  cpSync(path.join(import.meta.dirname, "fake-launchctl"), path.join(home, "bin/launchctl"));
  chmodSync(path.join(home, "bin/launchctl"), 0o755);
  Object.assign(env, {
    CUMULUS_TEST: "1", CUMULUS_NODE: found("node"), CUMULUS_VOLUMES: path.join(home, "volumes"),
    CUMULUS_POSTGRES_BIN: env.CUMULUS_POSTGRES_BIN ?? "/usr/lib/postgresql/16/bin",
    FAKE_LAUNCHD: path.join(home, "launchd"), PATH: `${path.join(home, "bin")}:${env.PATH}`,
  });
}

const command = path.join(shop, "shop");
const jobs = ["postgres", "payment", "media", "print", "gateway"] as const;
const pid = (job: string) => {
  const text = sh("launchctl", ["print", `gui/${process.getuid!()}/com.theCumulusBrand.shop.${job}`]).out;
  return Number(/^\s*pid = (\d+)$/m.exec(text)?.[1] ?? 0);
};
const version = async () => {
  try {
    const answer = (await (await fetch("http://127.0.0.1:8080/healthz")).json()) as { version: string; services: Record<string, string> };
    return Object.values(answer.services).join() === "up,up,up" ? answer.version : null;
  } catch {
    return null;
  }
};
const port = () => (JSON.parse(readFileSync(path.join(shop, "shop.json"), "utf8")) as { postgresPort?: number }).postgresPort ?? 5432;
const psql = (statement: string) => {
  const bin = mac ? "/opt/homebrew/opt/postgresql@16/bin" : env.CUMULUS_POSTGRES_BIN!;
  return ok(path.join(bin, "psql"), ["-XAt", "-h", path.join(shop, "run"), "-p", String(port()), "-d", "cumulus", "-c", statement]).trim();
};
const rows = () => psql("SELECT (SELECT string_agg(o::text, '|' ORDER BY id) FROM orders o) || (SELECT string_agg(f::text, '|' ORDER BY name) FROM media.files f)");
/** Path and content of every file below a folder. */
const tree = (folder: string): Record<string, string> => Object.fromEntries(
  (readdirSync(folder, { recursive: true }) as string[]).filter((name) => statSync(path.join(folder, name)).isFile()).sort()
    .map((name) => [name, createHash("sha256").update(readFileSync(path.join(folder, name))).digest("hex")]),
);
const key = (file: string) => /ccd_[\w-]+/.exec(readFileSync(path.join(shop, "secrets", file), "utf8"))![0];
async function call(device: string, method: string, route: string, body?: unknown): Promise<any> {
  const file = body instanceof Uint8Array;
  const answer = await fetch(`http://127.0.0.1:8080/api/${route}`, {
    method,
    headers: { Authorization: `Device ${key(device)}`, ...(body === undefined ? {} : { "Content-Type": file ? "image/jpeg" : "application/json" }) },
    ...(body === undefined ? {} : { body: file ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body) }),
  });
  const text = await answer.text();
  assert.ok(answer.ok, `${method} ${route}: ${answer.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
const answers = (host: string, at: number) => new Promise<boolean>((resolve) => {
  const line = net.connect({ host, port: at, timeout: 2000 }, () => (line.destroy(), resolve(true)));
  line.on("error", () => resolve(false)).on("timeout", () => (line.destroy(), resolve(false)));
});
const unpack = (archive: string) => {
  ok("tar", ["-xzf", archive, "-C", home]);
  return path.join(home, path.basename(archive).replace(/\.tar\.gz$/, ""));
};
/** What every service holds, with the programs it started. PostgreSQL's shared memory counts more than once. */
function memory(): string {
  const rows = ok("ps", ["-axo", "pid=,ppid=,rss="]).trim().split("\n").map((row) => row.trim().split(/\s+/).map(Number));
  const megabytes = (id: number): number => rows.reduce((sum, [own, parent, kilobytes]) => sum + (own === id ? kilobytes! / 1024 : parent === id ? megabytes(own!) : 0), 0);
  return [...jobs, "app"].filter((job) => pid(job)).map((job) => `${job} ${Math.round(megabytes(pid(job)))} MB`).join(", ");
}
const state = () => JSON.parse(readFileSync(path.join(shop, "state/backup.json"), "utf8")) as { last: { place: string; folder: string } | null; failure: { message: string } | null };

async function life(): Promise<void> {
  now("install");
  const v1 = unpack(first!);
  const v2 = unpack(second!);
  const name = (dir: string) => (JSON.parse(readFileSync(path.join(dir, "version.json"), "utf8")) as { version: string }).version;
  if (!mac && env.TEST_POSTGRES_PORT) {
    // The machine's own PostgreSQL may already have the usual port.
    mkdirSync(shop, { mode: 0o700 });
    const settings = JSON.parse(readFileSync(path.join(v1, "shop-mac/shop.example.json"), "utf8")) as object;
    writeFileSync(path.join(shop, "shop.json"), JSON.stringify({ ...settings, postgresPort: Number(env.TEST_POSTGRES_PORT) }));
  }
  let out = ok(path.join(v1, "shop"), ["install"]);
  console.log(out);
  assert.equal(await version(), name(v1));
  assert.match(await (await fetch("http://127.0.0.1:8080/staff/")).text(), /<html/);
  assert.match(await (await fetch("http://127.0.0.1:8080/pos/")).text(), /<html/);

  now("secrets: only for this user, never on screen or in a log");
  for (const secret of ["database-password", "booth.json", "devices.json", "payment.env", "media.env", "link-bang-nhan-vien.txt"]) {
    assert.equal(statSync(path.join(shop, "secrets", secret)).mode & 0o077, 0, secret);
  }
  assert.equal(statSync(shop).mode & 0o077, 0);
  const password = readFileSync(path.join(shop, "secrets/database-password"), "utf8").trim();
  const everything = [out, ...readdirSync(path.join(shop, "logs")).map((log) => readFileSync(path.join(shop, "logs", log), "utf8"))].join("\n");
  for (const secret of [password, key("booth.json"), key("link-bang-nhan-vien.txt")]) assert.ok(!everything.includes(secret));

  now("only the gateway is open to the shop's network");
  if (mac) {
    const open = ok("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-a", "-p", jobs.map(pid).join()]);
    console.log(open);
    assert.deepEqual([...open.matchAll(/TCP (\S+) \(LISTEN\)/g)].map((m) => m[1]).filter((at) => !at!.startsWith("127.0.0.1:")), ["*:8080"]);
  }
  const address = Object.values(networkInterfaces()).flat().find((at) => at && !at.internal && at.family === "IPv4")!.address;
  for (const at of [8080, 7001, 7002, 7003, 7004, port()]) assert.equal(await answers(address, at), at === 8080, `${address}:${at}`);

  now("installing again changes nothing");
  const programs = jobs.map(pid);
  const files = () => ({ ...tree(path.join(shop, "secrets")), ...tree(path.join(shop, "current/config")), settings: readFileSync(path.join(shop, "shop.json"), "utf8") });
  const before = files();
  out = ok(path.join(v1, "shop"), ["install"]);
  assert.match(out, /không có gì phải đổi/);
  assert.deepEqual(jobs.map(pid), programs);
  assert.deepEqual(files(), before);

  now("a service that dies comes back");
  const payment = pid("payment");
  process.kill(payment, "SIGKILL");
  await until("payment to come back", 40, async () => pid("payment") !== 0 && pid("payment") !== payment && (await version()));
  const server = Number(readFileSync(path.join(shop, "data/postgres/postmaster.pid"), "utf8").split("\n")[0]);
  process.kill(server, "SIGKILL");
  await until("PostgreSQL to come back", 60, async () => existsSync(path.join(shop, "data/postgres/postmaster.pid"))
    && Number(readFileSync(path.join(shop, "data/postgres/postmaster.pid"), "utf8").split("\n")[0]) !== server && (await version()));

  now("customers come");
  await call("link-bang-nhan-vien.txt", "POST", "payment/staff/shift/open", { staffName: "An", openingAmountVnd: 500_000 });
  await call("link-bang-nhan-vien.txt", "POST", "payment/staff/tickets", { packageId: "hoc-sinh", people: 2, method: "cash", note: "" });
  const code = randomBytes(16).toString("base64url");
  const photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(200_000)]);
  await call("booth.json", "PUT", `media/booth/sessions/${code}`, { sessionId: null, packageId: "hoc-sinh", digitalIncluded: true, lang: "vi", shotAt: new Date().toISOString() });
  await call("booth.json", "PUT", `media/booth/sessions/${code}/files/photo-1.jpg`, new Uint8Array(photo));
  await call("booth.json", "POST", `media/booth/sessions/${code}/complete`, { files: [{ name: "photo-1.jpg", bytes: photo.length }] });
  const visit = path.join(visits, "2026-12-26_14-03-22_A1B2");
  mkdirSync(path.join(visit, "sent"), { recursive: true });
  writeFileSync(path.join(visit, "photo-1.jpg"), randomBytes(300_000));
  writeFileSync(path.join(visit, "sheet-1.png"), randomBytes(100_000));
  writeFileSync(path.join(visit, "sent/print-1.json"), "{}");
  const forgotten = path.join(visits, "2026-10-01_10-00-00_C3D4");
  mkdirSync(forgotten);
  writeFileSync(path.join(forgotten, "photo-1.jpg"), "old");
  utimesSync(path.join(forgotten, "photo-1.jpg"), new Date("2026-10-01"), new Date("2026-10-01"));

  now("backup without the outer disk: inside the Mac, with a loud warning");
  out = ok(command, ["backup"]);
  assert.match(out, /CHƯA CÓ Ổ CỨNG RỜI/);
  assert.equal(state().last!.place, "inner");
  const checked = sh(command, ["check"]);
  console.log(checked.out);
  assert.equal(checked.code, 1);
  assert.match(checked.out, /\[LỖI {2}\] BẢN SAO LƯU MỚI NHẤT NẰM NGAY TRONG MÁY NÀY/);
  assert.match(checked.out, /ảnh của 1 lượt khách quá 30 ngày/);

  now("the outer disk is plugged in: launchd makes the backup by itself");
  plugIn();
  await until("a backup on the outer disk", 150, () => state().last!.place === "outer");
  assert.ok(existsSync(path.join(outer, "cumulus-DL01/photos/booth/2026-12-26_14-03-22_A1B2/sheet-1.png")));
  assert.ok(!existsSync(path.join(outer, "cumulus-DL01/photos/booth/2026-10-01_10-00-00_C3D4")), "photos whose time is over stay out");
  rmSync(forgotten, { recursive: true });

  now("an update that fails leaves the old version running");
  const keys = path.join(shop, "secrets/payment.env");
  const good = readFileSync(keys, "utf8");
  writeFileSync(keys, `${good}FAKE_BANK_SECRET=dev-only\n`);
  const failed = sh(path.join(v2, "shop"), ["install"]);
  console.log(failed.out);
  assert.equal(failed.code, 1);
  assert.match(failed.out, /FAKE_BANK_SECRET must not be set in production/);
  assert.equal(await version(), name(v1));
  writeFileSync(keys, good);

  now("update, then go back");
  ok(path.join(v2, "shop"), ["install"]);
  assert.equal(await version(), name(v2));
  if (existsSync(path.join(v2, "CumulusCorner.app"))) {
    await until("the booth app", 30, () => pid("app"));
    assert.match(readFileSync(path.join(visits, "../booth.json"), "utf8"), /http:\/\/127\.0\.0\.1:8080/);
    console.log("the booth app of the release runs");
    await sleep(5000);
  }
  console.log(`memory: ${memory()}`);
  ok(command, ["rollback"]);
  assert.equal(await version(), name(v1));
  assert.equal(pid("app"), 0);
  assert.ok(!existsSync(path.join(shop, "releases", name(v2), "config")), "no keys in a release that does not run");

  now("a log that grew too large is emptied while the service goes on writing");
  const log = path.join(shop, "logs/gateway.log");
  writeFileSync(log, Buffer.alloc(21 * 1024 * 1024, "x\n"), { flag: "a" });
  ok(command, ["minute"]);
  await fetch("http://127.0.0.1:8080/api/payment/staff/shift");
  await sleep(500);
  const written = readFileSync(log);
  assert.ok(written.length > 0 && written.length < 100_000, `${written.length} bytes`);
  assert.ok(!written.includes(0), "written at the old place, with a hole before it");

  now("everything is lost, and comes back from the outer disk");
  ok(command, ["backup"]);
  const [oldRows, oldVisits, oldMedia] = [rows(), tree(visits), tree(path.join(shop, "data/media/visits"))];
  assert.ok(oldRows.length > 100);
  ok(command, ["stop"]);
  for (const job of jobs) assert.equal(pid(job), 0, job);
  for (const lost of ["data/postgres", "data/media"]) rmSync(path.join(shop, lost), { recursive: true });
  rmSync(visits, { recursive: true });
  out = ok(command, ["install"]);
  assert.equal(psql("SELECT count(*) FROM orders"), "0");
  // A closed shift asks for a backup, which would now cover up the good ones.
  writeFileSync(path.join(shop, "data/shift-dumps/payment-DL01-20261226T150000Z.dump"), "");
  assert.equal(sh(command, ["minute"]).code, 1);
  assert.match(state().failure!.message, /Database này mới tạo/);
  out = ok(command, ["restore", "latest"]);
  console.log(out);
  assert.equal(rows(), oldRows);
  assert.deepEqual(tree(visits), oldVisits);
  assert.deepEqual(tree(path.join(shop, "data/media/visits")), oldMedia);
  assert.equal(await version(), name(v1));

  now("after a power cut the number of the old PostgreSQL belongs to another program");
  ok(command, ["stop"]);
  writeFileSync(path.join(shop, "data/postgres/postmaster.pid"), `${process.pid}\n${shop}/data/postgres\n1\n${port()}\n${shop}/run\n127.0.0.1\n  1 1\nready\n`);
  ok(command, ["start"]);
  await until("the shop to come up", 60, version);
  assert.equal(rows(), oldRows);

  now("stopped, nothing is left running");
  ok(command, ["stop"]);
  assert.equal(await version(), null);
}

try {
  await life();
  console.log(`\nAll good after ${Math.round((Date.now() - started) / 1000)} s`);
} catch (err) {
  console.error(`\nFAILED at: ${step}\n`, err);
  const logs = path.join(shop, "logs");
  for (const log of existsSync(logs) ? readdirSync(logs) : []) {
    console.error(`--- ${log}\n${readFileSync(path.join(logs, log), "utf8").split("\n").slice(-25).join("\n")}`);
  }
  process.exitCode = 1;
} finally {
  sh(command, ["stop"]);
  if (mac && attached) sh("hdiutil", ["detach", "-force", attached]);
  for (const job of undo) job();
  rmSync(home, { recursive: true, force: true });
}
