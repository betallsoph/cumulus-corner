import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApiClientBundle } from "./support/build-api-client.mjs";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const configuredBase = "https://download-env-contract.example/download";

let bundleDir = "";

afterEach(() => {
  vi.unstubAllGlobals();
  if (bundleDir) {
    rmSync(bundleDir, { recursive: true, force: true });
    bundleDir = "";
  }
});

async function buildProbe(publicDownloadApi: string) {
  bundleDir = mkdtempSync(join(tmpdir(), "download-api-client-"));
  return buildApiClientBundle(publicDownloadApi, bundleDir);
}

describe("PUBLIC_DOWNLOAD_API in production client bundles", () => {
  it(
    "inlines the configured API base into client JS that imports api.ts",
    async () => {
      const bundlePath = await buildProbe(configuredBase);
      const src = readFileSync(bundlePath, "utf8");
      expect(src).toContain(configuredBase);
    },
    120_000,
  );

  it(
    "uses the configured base for HTTP session fetch from the built client",
    async () => {
      const bundlePath = await buildProbe(configuredBase);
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

      const { getDownloadSession } = await import(pathToFileURL(bundlePath).href);
      await getDownloadSession("share-code");

      expect(fetchMock).toHaveBeenCalledWith(
        `${configuredBase}/download-sessions/share-code`,
        expect.objectContaining({ cache: "no-store" }),
      );
    },
    120_000,
  );

  it(
    "routes to the mock stub when PUBLIC_DOWNLOAD_API is empty in the built client",
    async () => {
      const bundlePath = await buildProbe("");
      const { getDownloadSession } = await import(pathToFileURL(bundlePath).href);
      await expect(getDownloadSession("share-code")).rejects.toThrow(/mock not implemented/);
    },
    120_000,
  );
});