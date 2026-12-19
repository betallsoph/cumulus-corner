import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const testFile = fileURLToPath(import.meta.url);
const configuredBase = "https://download-env-contract.example/download";
const clientEnvPath = join(portalRoot, ".svelte-kit/generated/build/env/public/client.js");
const isHarness = process.env.DOWNLOAD_API_ENV_TEST === "1";

function buildWithEnv(publicDownloadApi: string) {
  execFileSync("npm", ["run", "build"], {
    cwd: portalRoot,
    env: { ...process.env, PUBLIC_DOWNLOAD_API: publicDownloadApi },
    stdio: "pipe",
  });
}

function runHarness(publicDownloadApi: string, testName: string) {
  execFileSync("npx", ["vitest", "run", testFile, "-t", testName], {
    cwd: portalRoot,
    env: {
      ...process.env,
      DOWNLOAD_API_ENV_TEST: "1",
      PUBLIC_DOWNLOAD_API: publicDownloadApi,
    },
    stdio: "pipe",
  });
}

if (isHarness) {
  describe("PUBLIC_DOWNLOAD_API harness", () => {
    it("uses the configured base for HTTP session fetch", async () => {
      const session = {
        status: "ready",
        shotAt: "2024-06-01T05:00:00+07:00",
        expiresAt: "2024-07-01T05:00:00+07:00",
        boothNumber: 1,
        lang: null,
        files: [],
        zip: null,
        unlock: null,
      };
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify(session), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const { getDownloadSession } = await import("../src/lib/api.ts");
      await getDownloadSession("share-code");

      expect(fetchMock).toHaveBeenCalledWith(
        `${configuredBase}/download-sessions/share-code`,
        expect.objectContaining({ cache: "no-store" }),
      );
    });

    it("routes to the mock stub when PUBLIC_DOWNLOAD_API is empty", async () => {
      const { getDownloadSession } = await import("../src/lib/api.ts");
      await expect(getDownloadSession("share-code")).rejects.toThrow(/mock not implemented/);
    });
  });
} else {
  describe("PUBLIC_DOWNLOAD_API", () => {
    it(
      "is emitted into the SvelteKit client env module when set at build time",
      () => {
        buildWithEnv(configuredBase);
        const src = readFileSync(clientEnvPath, "utf8");
        expect(src).toContain(`export const PUBLIC_DOWNLOAD_API = "${configuredBase}"`);
        buildWithEnv("");
      },
      120_000,
    );

    it("uses the configured base for HTTP session fetch", () => {
      runHarness(configuredBase, "uses the configured base for HTTP session fetch");
    });

    it("routes to the mock stub when PUBLIC_DOWNLOAD_API is empty", () => {
      runHarness("", "routes to the mock stub when PUBLIC_DOWNLOAD_API is empty");
    });
  });
}