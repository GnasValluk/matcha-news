import { describe, expect, it } from "vitest";
import { getSiteRobots, isIndexable } from "@/lib/site";

describe("isIndexable", () => {
  it("indexes only on production", () => {
    expect(isIndexable("production")).toBe(true);
    expect(isIndexable("production", "production")).toBe(true);
    expect(isIndexable("staging")).toBe(false);
    expect(isIndexable("development")).toBe(false);
  });

  it("never indexes Vercel preview or development deployments", () => {
    expect(isIndexable("production", "preview")).toBe(false);
    expect(isIndexable("production", "development")).toBe(false);
  });
});

describe("getSiteRobots", () => {
  it("returns noindex, nofollow for non-indexable sites", () => {
    expect(getSiteRobots(false)).toEqual({ index: false, follow: false });
  });

  it("returns index, follow for indexable sites", () => {
    expect(getSiteRobots(true)).toEqual({ index: true, follow: true });
  });
});
