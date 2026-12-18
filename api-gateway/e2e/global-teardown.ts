import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), ".stack-env.json");

export default async function globalTeardown() {
  try {
    const env = JSON.parse(readFileSync(envPath, "utf8")) as { fpPid?: number; gwPid?: number };
    for (const pid of [env.gwPid, env.fpPid]) {
      if (pid) {
        try {
          process.kill(pid, "SIGTERM");
        } catch {
          /* already stopped */
        }
      }
    }
  } catch {
    /* no env file */
  }
}