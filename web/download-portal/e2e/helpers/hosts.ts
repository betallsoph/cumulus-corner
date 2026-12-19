import { expect, type Page } from "@playwright/test";

export function trackAllowedHosts(page: Page, baseURL: string, apiOrigin?: string) {
  const allowed = new Set<string>();
  allowed.add(new URL(baseURL).host);
  if (apiOrigin) allowed.add(new URL(apiOrigin).host);

  const disallowed: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    const host = new URL(url).host;
    if (!allowed.has(host)) disallowed.push(url);
  });

  return {
    assertOnlyAllowed() {
      expect(disallowed, disallowed.join("\n")).toEqual([]);
    },
  };
}