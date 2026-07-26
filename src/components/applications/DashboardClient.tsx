"use client";

import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TopNav } from "@/components/applications/TopNav";
import { MetricsBar } from "@/components/metrics/MetricsBar";
import { DataTable } from "@/components/applications/DataTable";
import { ApplicationSheet } from "@/components/applications/ApplicationSheet";
import {
  createApplication,
  updateApplication,
  deleteApplication,
} from "@/lib/actions/applications";
import {
  APPLICATION_STATUSES,
  type Application,
  type ApplicationInput,
  type ApplicationMetrics,
  type ApplicationStatus,
} from "@/lib/validation";

interface DashboardClientProps {
  applications: Application[];
  metrics: ApplicationMetrics;
}

export function DashboardClient({
  applications: initialApps,
  metrics: initialMetrics,
}: DashboardClientProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showSheet, setShowSheet] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);

  const openNew = useCallback(() => {
    setEditing(null);
    setShowSheet(true);
  }, []);

  const openEdit = useCallback((app: Application) => {
    setEditing(app);
    setShowSheet(true);
  }, []);

  const closeSheet = useCallback(() => {
    setShowSheet(false);
    setEditing(null);
  }, []);

  const handleSave = useCallback(
    async (input: ApplicationInput) => {
      if (editing) {
        await updateApplication(editing.id, input);
        toast.success("Application updated");
      } else {
        await createApplication(input);
        toast.success("Application created");
      }
      startTransition(() => router.refresh());
    },
    [editing, router],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteApplication(id);
      toast.success("Application deleted");
      startTransition(() => router.refresh());
    },
    [router],
  );

  const handleStatusChange = useCallback(
    async (id: string, status: ApplicationStatus) => {
      await updateApplication(id, { status });
      startTransition(() => router.refresh());
    },
    [router],
  );

  return (
    <>
      <TopNav search={search} onSearch={setSearch} />
      <div className="py-6">
        <MetricsBar stats={initialMetrics} />

        {/* Filter bar — matches prototype */}
        <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? "")}>
            <SelectTrigger className="w-[160px] text-[13px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {APPLICATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={openNew} className="gap-1.5">
            <Plus className="size-4" />
            New Application
          </Button>
        </div>

        <DataTable
          data={initialApps}
          search={search}
          statusFilter={statusFilter}
          onEdit={openEdit}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
          onNew={openNew}
        />

        <ApplicationSheet
          open={showSheet}
          editing={editing}
          onClose={closeSheet}
          onSave={handleSave}
        />
      </div>
    </>
  );
}
