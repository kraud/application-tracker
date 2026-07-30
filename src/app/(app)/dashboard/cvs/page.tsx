import { listCvs } from "@/lib/actions/cvs";
import { DashboardCvsClient } from "@/components/cvs/DashboardCvsClient";

export default async function CvsPage() {
  const cvs = await listCvs();
  return <DashboardCvsClient cvs={cvs} />;
}
