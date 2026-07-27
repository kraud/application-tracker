import { StatCard } from "@/components/metrics/StatCard";

export function MetricsBar({
  stats,
}: {
  stats: { total: number; interviewing: number; offer: number; pendingFollowups: number };
}) {
  return (
    <div className="mb-8 grid grid-cols-4 gap-4 max-[920px]:grid-cols-2 max-[480px]:grid-cols-1">
      <StatCard label="Total Applications" value={stats.total} />
      <StatCard label="Active Interviews" value={stats.interviewing} />
      <StatCard label="Offers Received" value={stats.offer} />
      <StatCard label="Actions Due" value={stats.pendingFollowups} />
    </div>
  );
}
