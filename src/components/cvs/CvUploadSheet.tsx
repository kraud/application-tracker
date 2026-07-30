"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { createCv, updateCv } from "@/lib/actions/cvs";
import { uploadCvFile, getCurrentUserId } from "@/lib/cv-storage-client";
import { CV_FORMATS, type CvFormat } from "@/lib/validation";

interface CvUploadSheetProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const MAX_FILE_SIZE = 5_242_880; // 5 MB
const SOURCE_MAX_CHARS = 200_000;

const ALLOWED_MIME: Record<CvFormat, string[]> = {
  pdf: ["application/pdf"],
  latex: ["text/x-tex", "application/octet-stream"],
};

export function CvUploadSheet({ open, onClose, onSaved }: CvUploadSheetProps) {
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<CvFormat>("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [latexPreview, setLatexPreview] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setTitle("");
      setFormat("pdf");
      setFile(null);
      setLatexPreview("");
      setSaving(false);
    }
  }, [open]);

  // Escape key dismiss
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const validateFile = useCallback(
    (f: File): boolean => {
      const allowed = ALLOWED_MIME[format];
      if (!allowed.includes(f.type) && f.type !== "") {
        toast.error(
          format === "pdf"
            ? "Only PDF files are accepted"
            : "Only .tex files are accepted",
        );
        return false;
      }
      if (f.size > MAX_FILE_SIZE) {
        toast.error("File must be 5 MB or less");
        return false;
      }
      return true;
    },
    [format],
  );

  const handleFileSelect = useCallback(
    async (f: File) => {
      if (!validateFile(f)) return;
      setFile(f);
      if (format === "latex") {
        try {
          const text = await f.text();
          if (text.length > SOURCE_MAX_CHARS) {
            toast.error("LaTeX source too large");
            setFile(null);
            return;
          }
          setLatexPreview(text);
        } catch {
          toast.error("Could not read LaTeX file");
          setFile(null);
        }
      }
    },
    [format, validateFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer.files[0];
      if (f) handleFileSelect(f);
    },
    [handleFileSelect],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) handleFileSelect(f);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [handleFileSelect],
  );

  const handleRemove = useCallback(() => {
    setFile(null);
    setLatexPreview("");
  }, []);

  const canSave =
    title.trim().length > 0 && file !== null && !saving;

  const handleSave = useCallback(async () => {
    if (!canSave || !file) return;
    setSaving(true);
    try {
      const userId = await getCurrentUserId();
      const { id: cvId } = await createCv({
        title: title.trim(),
        format,
        source: format === "latex" ? latexPreview : null,
      });

      const path = await uploadCvFile(userId, cvId, format, file);

      // Update the file_path in the DB
      await updateCv(cvId, { file_path: path });

      toast.success("CV uploaded");
      onSaved();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not upload CV",
      );
    } finally {
      setSaving(false);
    }
  }, [canSave, file, title, format, latexPreview, onSaved]);

  const formatLabel = format === "latex" ? "LaTeX" : "PDF";

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full min-w-[45%] max-w-[680px] p-0 gap-0">
        <SheetHeader className="flex flex-row items-center justify-between px-7 py-5 border-b border-border sticky top-0 bg-card z-10">
          <SheetTitle className="text-lg font-semibold">Upload CV</SheetTitle>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close drawer">
            <X className="size-5" />
          </Button>
        </SheetHeader>

        <div className="flex flex-col flex-1 overflow-y-auto px-7 py-7 gap-5">
          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] text-muted-foreground font-medium">
              Title *
            </label>
            <Input
              placeholder="e.g. Software Engineer CV 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Format */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] text-muted-foreground font-medium">
              Format
            </label>
            <Select
              value={format}
              onValueChange={(v) => {
                setFormat(v as CvFormat);
                // Reset file when switching format
                setFile(null);
                setLatexPreview("");
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CV_FORMATS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {f === "latex" ? "LaTeX" : "PDF"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Upload zone */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted-foreground font-medium">
              {formatLabel} File *
            </span>
            <div
              className={
                "flex items-center justify-center rounded-lg border-2 border-dashed border-border p-4 text-[13px] text-muted-foreground transition-colors cursor-pointer hover:border-accent"
              }
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
            >
              {file ? (
                <div className="flex items-center gap-2">
                  <span className="truncate text-foreground">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove();
                    }}
                    className="shrink-0"
                    aria-label="Remove file"
                  >
                    <XCircle className="size-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ) : (
                "Click to upload or drag and drop"
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={format === "latex" ? ".tex" : ".pdf"}
                className="hidden"
                onChange={handleChange}
              />
            </div>
          </div>

          {/* LaTeX preview */}
          {format === "latex" && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] text-muted-foreground font-medium">
                Extracted LaTeX Source (read-only preview)
              </label>
              <div className="rounded-lg border border-border bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words max-h-[360px] overflow-y-auto">
                {latexPreview ||
                  "\\documentclass{article}\n\\begin{document}\n\n% CV content will appear here after upload\n\n\\end{document}"}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-7 py-5 border-t border-border">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!canSave}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
