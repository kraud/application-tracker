import { getApplications, getApplicationMetrics } from "@/lib/actions/applications";
import { getLatexCvCount } from "@/lib/actions/cvs";
import { DashboardClient } from "@/components/applications/DashboardClient";

export default async function DashboardPage() {
  const [applications, metrics, latexCvCount] = await Promise.all([
    getApplications(),
    getApplicationMetrics(),
    getLatexCvCount(),
  ]);

  return <DashboardClient applications={applications} metrics={metrics} latexCvCount={latexCvCount} />;
}
