import { dropDatabase, readStackEnv, type StackEnv } from "./payment.ts";

export default async function globalTeardown() {
  let env: StackEnv;
  try {
    env = readStackEnv();
  } catch {
    return; // setup never got far enough to start anything
  }
  for (const pid of [env.gwPid, env.fpPid]) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* already stopped */
    }
  }
  if (env.databaseUrl) await dropDatabase();
}
