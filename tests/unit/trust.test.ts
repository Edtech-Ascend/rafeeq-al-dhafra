import { describe, expect, it } from "vitest";
import { levelOf, looksSuspicious, riskyMessage } from "@/lib/trust";

describe("trust", () => {
  it("levels", () => {
    expect(levelOf({ verified: false, done: 9, openReports: 0 })).toBe("new");
    expect(levelOf({ verified: true, done: 2, openReports: 0 })).toBe("verified");
    expect(levelOf({ verified: true, done: 3, openReports: 0 })).toBe("trusted");
    expect(levelOf({ verified: true, done: 5, openReports: 1 })).toBe("verified");
  });
  it("risky chat messages", () => {
    expect(riskyMessage("see you at 6")).toBe(false);
    expect(riskyMessage("pay here https://x.y/pay")).toBe(true);
    expect(riskyMessage("send to AE07 0331 2345 6789 0123 456")).toBe(true);
    expect(riskyMessage("go to pay-now.com")).toBe(true);
  });
  it("suspicious reviews", () => {
    expect(looksSuspicious({ authorAgeDays: 1, authorTargets: 1, stars: 5, newReviewsSameTargetToday: 0 })).toBe(true);
    expect(looksSuspicious({ authorAgeDays: 1, authorTargets: 3, stars: 4, newReviewsSameTargetToday: 2 })).toBe(true);
    expect(looksSuspicious({ authorAgeDays: 30, authorTargets: 1, stars: 5, newReviewsSameTargetToday: 5 })).toBe(false);
    expect(looksSuspicious({ authorAgeDays: 1, authorTargets: 2, stars: 5, newReviewsSameTargetToday: 0 })).toBe(false);
  });
});
