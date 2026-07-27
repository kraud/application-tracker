import { describe, it, expect } from "vitest";
import { computeMetrics } from "@/lib/metrics";

describe("computeMetrics", () => {
  const today = "2026-07-27";

  const fixtures = [
    { status: "Wishlist", follow_up_date: null },
    { status: "Applied", follow_up_date: null },
    { status: "Interviewing", follow_up_date: null },
    { status: "Offer", follow_up_date: null },
    { status: "Rejected", follow_up_date: null },
    // past follow-up, Interviewing → counts as pending
    { status: "Interviewing", follow_up_date: "2026-07-20" },
    // past follow-up, Applied → counts as pending
    { status: "Applied", follow_up_date: "2026-07-20" },
    // past follow-up, Offer → excluded from pending
    { status: "Offer", follow_up_date: "2026-07-20" },
    // past follow-up, Rejected → excluded from pending
    { status: "Rejected", follow_up_date: "2026-07-20" },
    // future follow-up → not pending
    { status: "Applied", follow_up_date: "2026-08-15" },
    // null date → not pending
    { status: "Applied", follow_up_date: null },
    // empty string date → not pending
    { status: "Applied", follow_up_date: "" },
  ];

  const result = computeMetrics(fixtures, today);

  it("computes total as the number of rows", () => {
    expect(result.total).toBe(12);
  });

  it("counts rows with status 'Interviewing'", () => {
    expect(result.interviewing).toBe(2);
  });

  it("counts rows with status 'Offer'", () => {
    expect(result.offer).toBe(2);
  });

  it("counts pending follow-ups: past/equal date, truthy date, status not Offer or Rejected", () => {
    // Eligible rows:
    // - Interviewing + "2026-07-20" (past, status ok)
    // - Applied + "2026-07-20" (past, status ok)
    // Excluded:
    // - Offer + "2026-07-20" (Offer excluded)
    // - Rejected + "2026-07-20" (Rejected excluded)
    // - Applied + "2026-08-15" (future)
    // - Applied + null (no date)
    // - Applied + "" (falsy date — treated as no date)
    expect(result.pendingFollowups).toBe(2);
  });
});
