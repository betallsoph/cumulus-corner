import { execSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const agRoot = path.resolve(here, "..");
const dist = path.join(agRoot, "dist");
const envPath = path.join(here, ".stack-env.json");

function run(cmd: string, cwd: string) {
  execSync(cmd, { cwd, stdio: "inherit", env: process.env });
}

function parseKeysAdd(out: string): { id: string; key: string; link: string } {
  const lines = out.trim().split("\n");
  const id = lines[0]?.replace(/^device (.+) created.*$/, "$1") ?? "";
  const key = lines.find((l) => l.startsWith("key (shown once):"))?.slice("key (shown once):".length).trim() ?? "";
  const link = lines.find((l) => l.startsWith("link:"))?.slice("link:".length).trim() ?? "";
  return { id, key, link };
}

export default async function globalSetup() {
  run(`bash "${path.join(agRoot, "scripts/build-dist.sh")}"`, agRoot);

  const gw = path.join(dist, "cumulus-gateway");
  const fp = path.join(dist, "fake-payment");
  const cfg = path.join(dist, "dev-config.json");

  writeFileSync(path.join(dist, "devices.json"), '{"devices":[]}\n');

  const boothOut = execSync(`"${gw}" keys add --config "${cfg}" --kind booth --name "E2E Booth 1"`, {
    cwd: dist,
    encoding: "utf8",
  });
  const booth = parseKeysAdd(boothOut);

  const fpSettings = path.join(dist, "fakepay-settings.json");
  writeFileSync(
    fpSettings,
    JSON.stringify(
      {
        discrepancyThresholdVnd: 10000,
        reportRecipients: ["Area Manager (sample)", "Shop Owner (sample)"],
        addonAutoPaySeconds: 8,
        boothDevices: { [booth.id]: 1 },
      },
      null,
      2,
    ) + "\n",
  );

  const fpProc = spawn(fp, ["-listen", "127.0.0.1:7001", "-settings", fpSettings], {
    cwd: dist,
    stdio: "ignore",
    detached: true,
  });
  const gwProc = spawn(gw, ["serve", "-config", cfg], {
    cwd: dist,
    stdio: "ignore",
    detached: true,
  });
  fpProc.unref();
  gwProc.unref();

  await new Promise((r) => setTimeout(r, 800));

  const posOut = execSync(`"${gw}" keys add --config "${cfg}" --kind pos-ipad --name "E2E iPad"`, {
    cwd: dist,
    encoding: "utf8",
  });
  const staffOut = execSync(`"${gw}" keys add --config "${cfg}" --kind staff-pc --name "E2E staff"`, {
    cwd: dist,
    encoding: "utf8",
  });
  const revokedOut = execSync(`"${gw}" keys add --config "${cfg}" --kind pos-ipad --name "Revoked iPad"`, {
    cwd: dist,
    encoding: "utf8",
  });

  const pos = parseKeysAdd(posOut);
  const staff = parseKeysAdd(staffOut);
  const revoked = parseKeysAdd(revokedOut);

  execSync(`"${gw}" keys revoke --config "${cfg}" "${revoked.id}"`, { cwd: dist });

  const baseUrl = "http://127.0.0.1:8080";
  const deadline = Date.now() + 10_000;
  let staffOk = false;
  let posOk = false;
  while (Date.now() < deadline) {
    staffOk = await fetch(`${baseUrl}/api/payment/staff/status`, {
      headers: { authorization: `Device ${staff.key}` },
    })
      .then((r) => r.status === 200)
      .catch(() => false);
    posOk = await fetch(`${baseUrl}/api/payment/pos/status`, {
      headers: { authorization: `Device ${pos.key}` },
    })
      .then((r) => r.status === 200)
      .catch(() => false);
    if (staffOk && posOk) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!staffOk || !posOk) {
    throw new Error(
      `device links not ready after 10s (staff ${staffOk ? "200" : "not 200"}, iPad ${posOk ? "200" : "not 200"})`,
    );
  }

  const stack = {
    fpPid: fpProc.pid,
    gwPid: gwProc.pid,
    baseUrl,
    posLink: pos.link,
    staffLink: staff.link,
    posDeviceId: pos.id,
    revokedPosLink: revoked.link,
    staffKey: staff.key,
    boothKey: booth.key,
  };
  mkdirSync(here, { recursive: true });
  writeFileSync(envPath, JSON.stringify(stack, null, 2));
}

export function readStackEnv(): {
  baseUrl: string;
  posLink: string;
  staffLink: string;
  posDeviceId: string;
  revokedPosLink: string;
  staffKey: string;
  boothKey: string;
} {
  return JSON.parse(readFileSync(envPath, "utf8"));
}