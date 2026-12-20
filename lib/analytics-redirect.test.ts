import { describe, expect, it } from "vitest";
// @ts-expect-error Next's compiled matcher ships without type declarations here
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import nextConfig from "../next.config";

describe("AC-35 analytics redirect", async () => {
  const rules = await nextConfig.redirects!();
  const rule = rules.find((r) => r.source.endsWith("/analytics"))!;
  const matches = (path: string): boolean =>
    (pathToRegexp(rule.source) as RegExp).test(path);

  it("is a temporary redirect to the dashboard analytics tab", () => {
    expect(rule).toBeDefined();
    expect(rule.destination).toBe("/:orgSlug/admin-dashboard?tab=analytics");
    expect(rule.permanent).toBe(false);
  });

  it("matches /<org>/analytics only", () => {
    expect(matches("/acm/analytics")).toBe(true);
    expect(matches("/api/analytics")).toBe(false);
    expect(matches("/api/analytics/attendance")).toBe(false);
    expect(matches("/acm/analytics/x")).toBe(false);
  });
});
