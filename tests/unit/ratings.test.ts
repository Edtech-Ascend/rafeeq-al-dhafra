import { describe, expect, it } from "vitest";
import { isTopRated, rankScore } from "@/lib/ratings";

describe("ratings", () => {
  it("many great reviews beat one perfect review", () => {
    expect(rankScore({ avg: 4.9, count: 20, jobs: 20 })).toBeGreaterThan(rankScore({ avg: 5, count: 1, jobs: 1 }));
  });
  it("a new person sits between good and bad", () => {
    const fresh = rankScore({ avg: 0, count: 0, jobs: 0 });
    expect(fresh).toBeGreaterThan(rankScore({ avg: 2, count: 5, jobs: 5 }));
    expect(fresh).toBeLessThan(rankScore({ avg: 4.8, count: 5, jobs: 5 }));
  });
  it("Top rated needs at least 3 reviews averaging 4.7+", () => {
    expect(isTopRated({ avg: 5, count: 2 })).toBe(false);
    expect(isTopRated({ avg: 4.7, count: 3 })).toBe(true);
    expect(isTopRated({ avg: 4.6, count: 30 })).toBe(false);
  });
});
