"use client";

import { useState, useCallback, useTransition, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, ChevronDown, FileText } from "lucide-react";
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
import { ApplicationSheet, type FileSelection, type PrefillData } from "@/components/applications/ApplicationSheet";
import { CustomCvSheet } from "@/components/applications/CustomCvSheet";
import {
  createApplication,
  updateApplication,
  deleteApplication,
  getSignedApplicationFile,
} from "@/lib/actions/applications";
import { copyCvToApplication } from "@/lib/actions/copy-cv";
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
  latexCvCount: number;
}

export function DashboardClient({
  applications: initialApps,
  metrics: initialMetrics,
  latexCvCount,
}: DashboardClientProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [companyFilter, setCompanyFilter] = useState<string[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);
   const [prefill, setPrefill] = useState<PrefillData | undefined>(undefined);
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
    setPrefill(undefined);
    setShowSheet(true);
  }, []);

  const openEdit = useCallback((app: Application) => {
    setEditing(app);
    setPrefill(undefined);
    setShowSheet(true);
  }, []);

  const closeSheet = useCallback(() => {
    setShowSheet(false);
    setEditing(null);
    setPrefill(undefined);
  }, []);

  const openWizard = useCallback(() => {
    setShowWizard(true);
  }, []);

  const closeWizard = useCallback(() => {
    setShowWizard(false);
  }, []);

  // Click outside to close dropdown
  useEffect(() => {
    if (!showDropdown) return;
    const handler = (e: MouseEvent) => {
      if (splitRef.current && !splitRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showDropdown]);

  const handleWizardComplete = useCallback(
    (data: PrefillData) => {
      setShowWizard(false);
      setEditing(null);
      setPrefill(data);
      // Small delay to let the wizard close animation finish, then open form
      setTimeout(() => setShowSheet(true), 150);
    },
    [],
  );

  const handleSave = useCallback(
    async (
      input: ApplicationInput,
      files: { cvFile: FileSelection; coverLetterFile: FileSelection },
      selectedCvId?: string,
    ) => {
      const userId = await getCurrentUserId();
      const paths: {
        cvFilePath?: string | null;
        coverLetterFilePath?: string | null;
      } = {};

      if (editing) {
        await updateApplication(editing.id, input);

        // Library CV takes precedence over file upload
        if (selectedCvId) {
          const path = await copyCvToApplication(selectedCvId, editing.id);
          paths.cvFilePath = path;
        }

        for (const [kind, sel] of [
          ["cv", files.cvFile],
          ["cover_letter", files.coverLetterFile],
        ] as const) {
          const pathKey =
            kind === "cv" ? "cvFilePath" : "coverLetterFilePath";
          // Skip CV upload if library CV was selected
          if (kind === "cv" && selectedCvId) continue;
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

        // Library CV takes precedence
        if (selectedCvId) {
          const path = await copyCvToApplication(selectedCvId, id);
          paths.cvFilePath = path;
        }

        for (const [kind, sel] of [
          ["cv", files.cvFile],
          ["cover_letter", files.coverLetterFile],
        ] as const) {
          const pathKey =
            kind === "cv" ? "cvFilePath" : "coverLetterFilePath";
          if (kind === "cv" && selectedCvId) continue;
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

        {/* Filter bar */}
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

          {/* Split-button: New Application + Custom CV */}
          <div className="relative inline-flex" ref={splitRef}>
            <Button onClick={openNew} className="gap-1.5 rounded-r-none">
              <Plus className="size-4" />
              New Application
            </Button>
            <Button
              onClick={() => setShowDropdown((prev) => !prev)}
              className="gap-0 rounded-l-none border-l border-primary-foreground/20 px-2"
              aria-label="Open menu"
            >
              <ChevronDown className="size-4" />
            </Button>
            {showDropdown && (
              <div
                className="absolute top-full right-0 mt-1 z-20 min-w-[240px] bg-popover border border-border rounded-lg shadow-lg p-1"
                role="menu"
              >
                <button
                  className="flex items-start gap-3 w-full rounded-md px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors text-left"
                  onClick={() => { setShowDropdown(false); openNew(); }}
                  role="menuitem"
                >
                  <Plus className="size-4 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium">New Application</div>
                    <div className="text-xs text-muted-foreground">
                      Add a job application manually
                    </div>
                  </div>
                </button>
                <button
                  className={`flex items-start gap-3 w-full rounded-md px-3 py-2 text-sm text-left transition-colors ${
                    latexCvCount === 0
                      ? "opacity-40 cursor-not-allowed"
                      : "text-foreground hover:bg-accent"
                  }`}
                  onClick={() => {
                    if (latexCvCount === 0) return;
                    setShowDropdown(false);
                    openWizard();
                  }}
                  disabled={latexCvCount === 0}
                  title={
                    latexCvCount === 0
                      ? "No LaTeX CVs in your library"
                      : ""
                  }
                  role="menuitem"
                >
                  <FileText className="size-4 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium">Custom CV (LaTeX)</div>
                    <div className="text-xs text-muted-foreground">
                      {latexCvCount === 0
                        ? "No LaTeX CVs in library"
                        : "ATS-optimized with AI suggestions"}
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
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
          prefill={prefill}
        />

        <CustomCvSheet
          open={showWizard}
          onClose={closeWizard}
          onComplete={handleWizardComplete}
        />
      </div>
    </>
  );
}
