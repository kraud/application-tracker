"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteCv } from "@/lib/actions/cvs";
import type { Cv } from "@/lib/validation";
import { CvUploadSheet } from "@/components/cvs/CvUploadSheet";
import { TopNav } from "@/components/applications/TopNav";

interface DashboardCvsClientProps {
  cvs: Cv[];
}

export function DashboardCvsClient({ cvs: initialCvs }: DashboardCvsClientProps) {
  const router = useRouter();
  const [cvs, setCvs] = useState<Cv[]>(initialCvs);
  const [search, setSearch] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  // Sync local state when server data refreshes (e.g. after upload)
  useEffect(() => {
    setCvs(initialCvs);
  }, [initialCvs]);

  const openUpload = useCallback(() => setShowUpload(true), []);
  const closeUpload = useCallback(() => setShowUpload(false), []);

  const handleDelete = useCallback(
    async (cvId: string) => {
      try {
        await deleteCv(cvId);
        setCvs((prev) => prev.filter((cv) => cv.id !== cvId));
        toast.success("CV deleted");
        router.refresh();
      } catch {
        toast.error("Could not delete CV");
      }
    },
    [router],
  );

  const handleSaved = useCallback(() => {
    setShowUpload(false);
    router.refresh();
  }, [router]);

  const filtered = cvs.filter((cv) =>
    cv.title.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <TopNav search={search} onSearch={setSearch} />
      <div className="py-6">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h1 className="text-lg font-semibold">CV Library</h1>
          <Button onClick={openUpload} className="gap-1.5">
            <Plus className="size-4" />
            Upload CV
          </Button>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-lg font-medium text-foreground mb-1">No CVs yet</p>
            <p className="text-sm">Upload a CV to get started.</p>
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(280px,1fr))] max-[640px]:grid-cols-1">
            {filtered.map((cv) => (
              <div
                key={cv.id}
                className="rounded-xl border border-border bg-card p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <h3 className="font-semibold text-base">{cv.title}</h3>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono ${
                      cv.format === "latex"
                        ? "bg-slate-100 text-slate-900"
                        : "bg-slate-100 text-muted-foreground"
                    }`}
                  >
                    {cv.format.toUpperCase()}
                  </span>
                </div>
                <p className="text-[13px] text-muted-foreground font-mono truncate">
                  {cv.file_path || "—"}
                </p>
                <div className="flex items-center justify-between mt-auto pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    {cv.created_at.slice(0, 10)}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(cv.id)}
                    className="h-8 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5 mr-1" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CvUploadSheet
        open={showUpload}
        onClose={closeUpload}
        onSaved={handleSaved}
      />
    </>
  );
}
