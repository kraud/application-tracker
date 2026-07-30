"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CreatableCombobox,
  type CreatableComboboxItem,
} from "@/components/applications/CreatableCombobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  applicationInputSchema,
  APPLICATION_STATUSES,
  type ApplicationInput,
  type Application,
} from "@/lib/validation";
import { listCvs } from "@/lib/actions/cvs";
import type { Cv } from "@/lib/validation";
export type FileSelection = File | "remove" | undefined;

export interface PrefillData {
  company?: string;
  positionTitle?: string;
  jobUrl?: string;
}

interface ApplicationSheetProps {
  open: boolean;
  editing: Application | null;
  companies: string[];
  prefill?: PrefillData;
  onClose: () => void;
  onSave: (
    input: ApplicationInput,
    files: { cvFile: FileSelection; coverLetterFile: FileSelection },
    selectedCvId?: string,
  ) => Promise<void>;
}

export function ApplicationSheet({
  open,
  editing,
  companies,
  prefill,
  onClose,
  onSave,
}: ApplicationSheetProps) {
  const form = useForm<ApplicationInput>({
    resolver: zodResolver(applicationInputSchema),
    defaultValues: {
      company: prefill?.company ?? "",
      positionTitle: prefill?.positionTitle ?? "",
      jobUrl: prefill?.jobUrl ?? "",
      status: "Applied",
      appliedDate: new Date().toISOString().slice(0, 10),
      followUpDate: "",
      contactName: "",
      contactEmail: "",
      notes: "",
    },
  });

  const [cvFile, setCvFile] = useState<FileSelection>(undefined);
  const [coverLetterFile, setCoverLetterFile] = useState<FileSelection>(undefined);
  const [selectedCvId, setSelectedCvId] = useState<string>("");
  const [libraryCvs, setLibraryCvs] = useState<Cv[]>([]);

  // Fetch PDF library CVs on open (application CV slot only accepts PDFs)
  useEffect(() => {
    if (open) {
      listCvs()
        .then((all) => setLibraryCvs(all.filter((cv) => cv.format === "pdf")))
        .catch(() => setLibraryCvs([]));
    }
  }, [open]);

  // Apply prefill on open
  useEffect(() => {
    if (prefill && open) {
      form.reset({
        company: prefill.company ?? "",
        positionTitle: prefill.positionTitle ?? "",
        jobUrl: prefill.jobUrl ?? "",
        status: "Applied",
        appliedDate: new Date().toISOString().slice(0, 10),
        followUpDate: "",
        contactName: "",
        contactEmail: "",
        notes: "",
      });
    }
  }, [prefill, open, form]);

  const [extraCompanies, setExtraCompanies] = useState<string[]>([]);
  const companyItems: CreatableComboboxItem[] = useMemo(
    () =>
      [...new Set([...companies, ...extraCompanies])].map((c) => ({
        id: c,
        label: c,
      })),
    [companies, extraCompanies],
  );

  useEffect(() => {
    setCvFile(undefined);
    setCoverLetterFile(undefined);
    if (editing) {
      form.reset({
        company: editing.company,
        positionTitle: editing.position_title,
        jobUrl: editing.job_url ?? "",
        status: editing.status,
        appliedDate: editing.applied_date,
        followUpDate: editing.follow_up_date ?? "",
        contactName: editing.contact_name ?? "",
        contactEmail: editing.contact_email ?? "",
        notes: editing.notes ?? "",
      });
    } else {
      form.reset({
        company: "",
        positionTitle: "",
        jobUrl: "",
        status: "Applied",
        appliedDate: new Date().toISOString().slice(0, 10),
        followUpDate: "",
        contactName: "",
        contactEmail: "",
        notes: "",
      });
    }
  }, [editing, open, form]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const onSubmit = async (input: ApplicationInput) => {
    const cvId = selectedCvId && selectedCvId !== "__upload" ? selectedCvId : undefined;
    await onSave(input, { cvFile, coverLetterFile }, cvId);
    onClose();
  };

  const isSubmitting = form.formState.isSubmitting;

const MAX_FILE_SIZE = 5_242_880; // 5 MB

function FileUploadField({
  label,
  currentName,
  selection,
  onSelect,
  onRemove,
}: {
  label: string;
  currentName: string | null;
  selection: FileSelection;
  onSelect: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const validate = useCallback(
    (file: File): boolean => {
      if (file.type !== "application/pdf") {
        toast.error("Only PDF files are accepted");
        return false;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error("File must be 5 MB or less");
        return false;
      }
      return true;
    },
    [],
  );

  const handleFile = useCallback(
    (file: File) => {
      if (validate(file)) onSelect(file);
    },
    [validate, onSelect],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset so the same file can be re-selected
      if (inputRef.current) inputRef.current.value = "";
    },
    [handleFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  let content: React.ReactNode;
  let hover = true;

  if (selection === "remove") {
    content = (
      <span className="text-destructive">File removed</span>
    );
    hover = false;
  } else if (selection instanceof File) {
    content = (
      <div className="flex items-center gap-2">
        <span className="truncate text-foreground">{selection.name}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="shrink-0"
          aria-label={`Remove ${label}`}
        >
          <XCircle className="size-4 text-muted-foreground hover:text-destructive" />
        </button>
      </div>
    );
  } else if (currentName) {
    // Edit mode: existing file — show a generic label, not the storage path
    const displayName = label.replace(/\s*\(PDF\)$/i, "");
    content = (
      <div className="flex items-center gap-2">
        <span className="truncate text-foreground">{displayName}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="shrink-0"
          aria-label={`Remove ${label}`}
        >
          <XCircle className="size-4 text-muted-foreground hover:text-destructive" />
        </button>
      </div>
    );
  } else {
    content = "Click to upload or drag and drop";
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted-foreground font-medium">
        {label}
      </span>
      <div
        className={
          "flex items-center justify-center rounded-lg border-2 border-dashed border-border p-4 text-[13px] text-muted-foreground transition-colors" +
          (hover ? " cursor-pointer hover:border-accent" : "")
        }
        onClick={() => inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        {content}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleChange}
        />
      </div>
    </div>
  );
}

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full min-w-[45%] p-0 gap-0">
        <SheetHeader className="flex flex-row items-center justify-between px-7 py-5 border-b border-border sticky top-0 bg-card z-10">
          <SheetTitle className="text-lg font-semibold">
            {editing ? "Edit Application" : "New Application"}
          </SheetTitle>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close drawer">
            <X className="size-5" />
          </Button>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col flex-1 overflow-y-auto px-7 py-7"
          >
            {/* Left + Right columns */}
            <div className="grid grid-cols-2 gap-5">
              <FormField
                control={form.control}
                name="company"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company *</FormLabel>
                    <FormControl>
                      <CreatableCombobox
                        items={companyItems}
                        value={
                          field.value
                            ? { id: field.value, label: field.value }
                            : null
                        }
                        onValueChange={(item) =>
                          field.onChange(
                            (item as CreatableComboboxItem | null)?.label ?? "",
                          )
                        }
                        onCreateItem={(label) => {
                          setExtraCompanies((prev) =>
                            prev.includes(label) ? prev : [...prev, label],
                          );
                          field.onChange(label);
                        }}
                        placeholder="e.g. Stripe"
                        emptyText="Type a new company"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="positionTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Position *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Senior Frontend Engineer"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="jobUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job URL</FormLabel>
                    <FormControl>
                      <Input
                        type="url"
                        placeholder="https://..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {APPLICATION_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="appliedDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Applied Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="followUpDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Follow-up Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Full-width fields */}
            <div className="grid grid-cols-2 gap-5 mt-5">
              <FormField
                control={form.control}
                name="contactName"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Contact Person</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Name, email, or LinkedIn"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contactEmail"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Contact Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="contact@example.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <textarea
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-y placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-ring"
                        placeholder="Any details worth remembering..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* CV library picker + File upload zones */}
            {libraryCvs.length > 0 && (
              <div className="flex flex-col gap-1.5 mt-5">
                <span className="text-[13px] text-muted-foreground font-medium">
                  Select CV from library
                </span>
                <Select
                  value={selectedCvId}
                  onValueChange={(v) => {
                    const val = v ?? "";
                    setSelectedCvId(val);
                    if (val === "__upload") {
                      setCvFile(undefined);
                    } else if (val) {
                      setCvFile(undefined);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    {(() => {
                      if (!selectedCvId || selectedCvId === "__upload") {
                        return <span className="text-muted-foreground">Upload new file…</span>;
                      }
                      const cv = libraryCvs.find((c) => c.id === selectedCvId);
                      return <span>[{cv?.format.toUpperCase() ?? "PDF"}] {cv?.title ?? selectedCvId}</span>;
                    })()}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__upload">Upload new file…</SelectItem>
                    {libraryCvs.map((cv) => (
                      <SelectItem key={cv.id} value={cv.id}>
                        [{cv.format.toUpperCase()}] {cv.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-5 mt-5">
              <FileUploadField
                label={selectedCvId && selectedCvId !== "__upload"
                  ? `CV: ${libraryCvs.find(c => c.id === selectedCvId)?.title ?? "Library CV"}`
                  : "CV / Resume (PDF)"}
                currentName={editing?.cv_file_path ?? null}
                selection={cvFile}
                onSelect={setCvFile}
                onRemove={() =>
                  setCvFile(editing ? "remove" : undefined)
                }
              />
              <FileUploadField
                label="Cover Letter (PDF)"
                currentName={editing?.cover_letter_file_path ?? null}
                selection={coverLetterFile}
                onSelect={setCoverLetterFile}
                onRemove={() =>
                  setCoverLetterFile(editing ? "remove" : undefined)
                }
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 mt-8">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {editing ? "Save Changes" : "Add Application"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
