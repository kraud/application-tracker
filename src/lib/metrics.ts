import type { ApplicationMetrics } from "@/lib/validation";

export function computeMetrics(
  rows: { status: string; follow_up_date: string | null }[],
  today: string,
): ApplicationMetrics {
  return {
    total: rows.length,
    interviewing: rows.filter((r) => r.status === "Interviewing").length,
    offer: rows.filter((r) => r.status === "Offer").length,
    pendingFollowups: rows.filter(
      (r) =>
        r.follow_up_date &&
        r.follow_up_date <= today &&
        r.status !== "Offer" &&
        r.status !== "Rejected",
    ).length,
  };
}
