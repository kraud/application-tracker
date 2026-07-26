import { getApplications, getApplicationMetrics } from "@/lib/actions/applications";
import { DashboardClient } from "@/components/applications/DashboardClient";

export default async function DashboardPage() {
  const [applications, metrics] = await Promise.all([
    getApplications(),
    getApplicationMetrics(),
  ]);

  return <DashboardClient applications={applications} metrics={metrics} />;
}
