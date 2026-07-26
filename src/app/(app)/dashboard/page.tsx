import { MetricsBar } from "@/components/metrics/MetricsBar";
import { EmptyState } from "@/components/applications/EmptyState";

export default function DashboardPage() {
  return (
    <>
      <MetricsBar
        stats={{ total: 0, interviewing: 0, offer: 0, pendingFollowups: 0 }}
      />
      <EmptyState />
    </>
  );
}
