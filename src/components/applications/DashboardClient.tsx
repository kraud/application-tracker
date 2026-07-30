"use client";

import { useState, useCallback, useTransition, useMemo } from "react";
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
import { Label } from "@/components/ui/label";
import { Switch, SwitchThumb } from "@/components/ui/switch";
import {
  CreatableCombobox,
  type CreatableComboboxItem,
} from "@/components/applications/CreatableCombobox";
import { TopNav } from "@/components/applications/TopNav";
import { MetricsBar } from "@/components/metrics/MetricsBar";
import { DataTable } from "@/components/applications/DataTable";
import { ApplicationSheet, type FileSelection } from "@/components/applications/ApplicationSheet";
import {
  createApplication,
  updateApplication,
  deleteApplication,
  getSignedApplicationFile,
} from "@/lib/actions/applications";
import {
  uploadApplicationFile,
  deleteApplicationFile,
  getCurrentUserId,
} from "@/lib/storage-client";
import {
  APPLICATION_STATUSES,
  uniqueCompanies,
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
  const [companyFilter, setCompanyFilter] = useState<string[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const companies = useMemo(() => uniqueCompanies(initialApps), [initialApps]);

  const companyItems: CreatableComboboxItem[] = useMemo(
    () => companies.map((c) => ({ id: c, label: c })),
    [companies],
  );
  const companyFilterItems: CreatableComboboxItem[] = useMemo(
    () => companyItems.filter((i) => companyFilter.includes(i.label)),
    [companyItems, companyFilter],
  );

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
    async (
      input: ApplicationInput,
      files: { cvFile: FileSelection; coverLetterFile: FileSelection },
    ) => {
      const userId = await getCurrentUserId();
      const paths: {
        cvFilePath?: string | null;
        coverLetterFilePath?: string | null;
      } = {};

      if (editing) {
        await updateApplication(editing.id, input);

        for (const [kind, sel] of [
          ["cv", files.cvFile],
          ["cover_letter", files.coverLetterFile],
        ] as const) {
          const pathKey =
            kind === "cv" ? "cvFilePath" : "coverLetterFilePath";
          if (sel instanceof File) {
            const path = await uploadApplicationFile(
              userId,
              editing.id,
              kind,
              sel,
            );
            paths[pathKey] = path;
          } else if (sel === "remove") {
            await deleteApplicationFile(userId, editing.id, kind).catch(
              () => {},
            );
            paths[pathKey] = null;
          }
        }
        if (Object.keys(paths).length > 0) {
          await updateApplication(editing.id, paths);
        }
        toast.success("Application updated");
      } else {
        const { id } = await createApplication(input);

        for (const [kind, sel] of [
          ["cv", files.cvFile],
          ["cover_letter", files.coverLetterFile],
        ] as const) {
          const pathKey =
            kind === "cv" ? "cvFilePath" : "coverLetterFilePath";
          if (sel instanceof File) {
            const path = await uploadApplicationFile(userId, id, kind, sel);
            paths[pathKey] = path;
          }
        }
        if (Object.keys(paths).length > 0) {
          await updateApplication(id, paths);
        }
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

  const handleFileClick = useCallback(
    async (appId: string, kind: "cv" | "cover_letter") => {
      try {
        const { url } = await getSignedApplicationFile(appId, kind);
        window.open(url, "_blank");
      } catch {
        toast.error("Could not open file");
      }
    },
    [],
  );

  return (
    <>
      <TopNav search={search} onSearch={setSearch} />
      <div className="py-6">
        <MetricsBar stats={initialMetrics} />

        {/* Filter bar — matches prototype */}
        <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <CreatableCombobox
              multiple
              creatable={false}
              items={companyItems}
              value={companyFilterItems}
              onValueChange={(next) =>
                setCompanyFilter(
                  (next as CreatableComboboxItem[]).map((i) => i.label),
                )
              }
              placeholder="Filter companies..."
              emptyText="No companies found"
              inputClassName="w-[200px]"
            />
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
            <Label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <Switch
                checked={includeArchived}
                onCheckedChange={setIncludeArchived}
              >
                <SwitchThumb />
              </Switch>
              Include archived
            </Label>
          </div>
          <Button onClick={openNew} className="gap-1.5">
            <Plus className="size-4" />
            New Application
          </Button>
        </div>

        <DataTable
          data={initialApps}
          search={search}
          statusFilter={statusFilter}
          companyFilter={companyFilter}
          includeArchived={includeArchived}
          onEdit={openEdit}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
          onNew={openNew}
          onFileClick={handleFileClick}
        />

        <ApplicationSheet
          open={showSheet}
          editing={editing}
          onClose={closeSheet}
          onSave={handleSave}
          companies={companies}
        />
      </div>
    </>
  );
}
