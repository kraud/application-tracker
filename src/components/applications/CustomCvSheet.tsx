"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  CheckCircle,
} from "lucide-react";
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
import {
  listLatexCvs,
  getLatexSource,
} from "@/lib/actions/cvs";
import { suggestCvChanges } from "@/lib/actions/cv-suggestions";
import {
  applySuggestions,
  createUiSuggestions,
  toggleAllSuggestions,
} from "@/lib/cv-suggestions-utils";
import type { Cv, UiSuggestion } from "@/lib/validation";
import type { PrefillData } from "@/components/applications/ApplicationSheet";

// ─── Wizard steps ───────────────────────────────────────────────

const WIZARD_STEPS = [
  "Offer Input",
  "Select CV",
  "Review",
  "Output",
  "Done",
] as const;

// ─── Component ──────────────────────────────────────────────────

interface CustomCvSheetProps {
  open: boolean;
  onClose: () => void;
  onComplete: (prefill: PrefillData) => void;
}

const SOURCE_MAX_CHARS = 200_000;

export function CustomCvSheet({
  open,
  onClose,
  onComplete,
}: CustomCvSheetProps) {
  // Stage
  const [stage, setStage] = useState(1);

  // S1 — offer input
  const [offerKind, setOfferKind] = useState<"url" | "text">("url");
  const [offerSource, setOfferSource] = useState("");

  // S2 — CV selection
  const [latexCvs, setLatexCvs] = useState<Cv[]>([]);
  const [selectedCvId, setSelectedCvId] = useState("");
  const [latexSource, setLatexSource] = useState("");
  const [suggesting, setSuggesting] = useState(false);

  // S3 — suggestions
  const [suggestions, setSuggestions] = useState<UiSuggestion[]>([]);
  const [selectAll, setSelectAll] = useState(false);
  const [suggestionMeta, setSuggestionMeta] = useState({
    positionTitle: "",
    company: "",
  });
  const [isMock, setIsMock] = useState(false);

  // S4 — output
  const [mergedDoc, setMergedDoc] = useState("");
  const [skippedCount, setSkippedCount] = useState(0);

  // Reset wizard on open
  useEffect(() => {
    if (open) {
      setStage(1);
      setOfferKind("url");
      setOfferSource("");
      setSelectedCvId("");
      setLatexSource("");
      setSuggestions([]);
      setSelectAll(false);
      setSuggestionMeta({ positionTitle: "", company: "" });
      setMergedDoc("");
      setSkippedCount(0);
      setIsMock(false);
      // Fetch LaTeX CVs
      listLatexCvs()
        .then(setLatexCvs)
        .catch(() => setLatexCvs([]));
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

  // ── Stage transitions ──────────────────────────────────────

  const canAdvanceS1 = useMemo(
    () => offerSource.trim().length > 0,
    [offerSource],
  );

  const canAdvanceS2 = useMemo(
    () => selectedCvId !== "" && !suggesting,
    [selectedCvId, suggesting],
  );

  const handleSuggest = useCallback(async () => {
    if (!selectedCvId) return;
    setSuggesting(true);
    try {
      // Fetch LaTeX source
      const { source } = await getLatexSource(selectedCvId);
      if (source.length > SOURCE_MAX_CHARS) {
        toast.error("LaTeX source too large for suggestions");
        setSuggesting(false);
        return;
      }
      setLatexSource(source);

      // Call LLM
      const result = await suggestCvChanges(
        offerSource.trim(),
        offerKind,
        selectedCvId,
      );

      setSuggestions(createUiSuggestions(result.suggestions));
      setSuggestionMeta(result.meta);
      setIsMock(result.mock);

      if (result.mock) {
        toast.info("Using mock suggestions (development mode)");
      }

      setStage(3);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not generate suggestions",
      );
    } finally {
      setSuggesting(false);
    }
  }, [selectedCvId, offerSource, offerKind]);

  const handleImplement = useCallback(() => {
    const { merged, skipped } = applySuggestions(
      latexSource,
      suggestions,
    );
    setMergedDoc(merged);
    setSkippedCount(skipped);
    if (skipped > 0) {
      toast.warning(`${skipped} change(s) could not be located`);
    }
    setStage(4);
  }, [latexSource, suggestions]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(mergedDoc);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  }, [mergedDoc]);

  const handleCreateApp = useCallback(() => {
    setStage(5);
    onComplete({
      company: suggestionMeta.company,
      positionTitle: suggestionMeta.positionTitle,
      jobUrl: offerKind === "url" ? offerSource.trim() : undefined,
    });
  }, [suggestionMeta, offerKind, offerSource, onComplete]);

  // ── Suggestion item helpers ─────────────────────────────────

  const toggleSuggestion = useCallback((id: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, accepted: !s.accepted } : s)),
    );
    setSelectAll(false);
  }, []);

  const editSuggestion = useCallback((id: string, text: string) => {
    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, editedSuggested: text } : s,
      ),
    );
  }, []);

  const toggleSelectAll = useCallback(() => {
    const next = !selectAll;
    setSelectAll(next);
    setSuggestions((prev) => toggleAllSuggestions(prev, next));
  }, [selectAll]);

  const acceptedCount = useMemo(
    () => suggestions.filter((s) => s.accepted).length,
    [suggestions],
  );

  // ── Render ─────────────────────────────────────────────────

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full min-w-[45%] max-w-[720px] p-0 gap-0"
      >
        {/* Header */}
        <SheetHeader className="flex flex-row items-center justify-between px-7 py-5 border-b border-border sticky top-0 bg-card z-10">
          <SheetTitle className="text-lg font-semibold">
            Custom CV — ATS Match
          </SheetTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X className="size-5" />
          </Button>
        </SheetHeader>

        {/* Body */}
        <div className="flex flex-col flex-1 overflow-y-auto px-7 py-7">
          {/* ── Wizard progress bar ── */}
          <div className="flex mb-6" aria-label="Wizard progress">
            {WIZARD_STEPS.map((label, i) => (
              <div
                key={i}
                className={`flex-1 text-center py-2 text-[11px] font-mono border-b-2 uppercase tracking-wider ${
                  i + 1 === stage
                    ? "text-foreground border-foreground"
                    : i + 1 < stage
                      ? "text-foreground border-foreground"
                      : "text-muted-foreground border-border"
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          {/* ── Stage 1: Offer input ── */}
          {stage === 1 && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] text-muted-foreground font-medium">
                  Source type
                </label>
                <Select
                  value={offerKind}
                  onValueChange={(v) => setOfferKind((v as "url" | "text") ?? "url")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="url">Job URL</SelectItem>
                    <SelectItem value="text">Paste offer text</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {offerKind === "url" ? (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] text-muted-foreground font-medium">
                    Job URL
                  </label>
                  <Input
                    type="url"
                    placeholder="https://..."
                    value={offerSource}
                    onChange={(e) => setOfferSource(e.target.value)}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] text-muted-foreground font-medium">
                    Paste offer text
                  </label>
                  <textarea
                    className="flex min-h-[160px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-y placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-ring"
                    placeholder="Paste the full job description here..."
                    value={offerSource}
                    onChange={(e) => setOfferSource(e.target.value)}
                  />
                </div>
              )}

              {/* Footer actions inside body */}
              <div className="flex justify-between items-center mt-4">
                <div /> {/* spacer */}
                <Button onClick={() => setStage(2)} disabled={!canAdvanceS1}>
                  Continue <ChevronRight className="size-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* ── Stage 2: Select CV + Suggest ── */}
          {stage === 2 && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] text-muted-foreground font-medium">
                  Select LaTeX CV
                </label>
                <Select
                  value={selectedCvId}
                  onValueChange={(v) => setSelectedCvId(v ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a CV..." />
                  </SelectTrigger>
                  <SelectContent>
                    {latexCvs.map((cv) => (
                      <SelectItem key={cv.id} value={cv.id}>
                        {cv.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" onClick={() => setStage(1)}>
                  <ChevronLeft className="size-4 mr-1" /> Back
                </Button>
                <Button
                  onClick={handleSuggest}
                  disabled={!canAdvanceS2}
                >
                  {suggesting ? (
                    <>
                      <Loader2 className="size-4 mr-1 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    "Suggest changes"
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ── Stage 3: Review suggestions ── */}
          {stage === 3 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-[13px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  {selectAll ? "Deselect all" : "Select all"}
                </button>
                <span className="text-[13px] text-muted-foreground font-mono">
                  {suggestions.length} suggestion
                  {suggestions.length !== 1 ? "s" : ""} found
                  {isMock && " (mock)"}
                </span>
              </div>

              <div
                className="flex flex-col gap-3 overflow-y-auto"
                style={{ maxHeight: "420px" }}
              >
                {suggestions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-[12px] text-muted-foreground font-mono uppercase tracking-wider">
                        {s.rationale
                          ? `ATS Match · ${s.rationale.slice(0, 60)}${s.rationale.length > 60 ? "…" : ""}`
                          : "ATS Match"}
                      </span>
                      <input
                        type="checkbox"
                        checked={s.accepted}
                        onChange={() => toggleSuggestion(s.id)}
                        className="mt-0.5"
                      />
                    </div>

                    {/* Current text */}
                    <div className="flex flex-col gap-1.5 mb-3">
                      <span className="text-[13px] text-muted-foreground font-medium">
                        Current text
                      </span>
                      <div className="rounded-lg border border-border bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words max-h-[96px] overflow-hidden">
                        {s.current}
                      </div>
                    </div>

                    {/* Suggested text */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[13px] text-muted-foreground font-medium">
                        Suggested text
                      </span>
                      <textarea
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-[13px] resize-y placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-ring"
                        value={s.editedSuggested}
                        onChange={(e) =>
                          editSuggestion(s.id, e.target.value)
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" onClick={() => setStage(2)}>
                  <ChevronLeft className="size-4 mr-1" /> Back
                </Button>
                <Button
                  onClick={handleImplement}
                  disabled={acceptedCount === 0}
                >
                  Implement {acceptedCount} change
                  {acceptedCount !== 1 ? "s" : ""}
                </Button>
              </div>
            </div>
          )}

          {/* ── Stage 4: Output ── */}
          {stage === 4 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <Button onClick={handleCopy} className="gap-1.5">
                  <Copy className="size-4" />
                  Copy to clipboard
                </Button>
                <p className="text-xs text-muted-foreground">
                  Paste into Overleaf (or your LaTeX editor) and compile to
                  PDF.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] text-muted-foreground font-medium">
                  Merged LaTeX Document
                </label>
                <textarea
                  className="flex min-h-[320px] w-full rounded-lg border border-border bg-muted p-3.5 font-mono text-xs leading-relaxed resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  value={mergedDoc}
                  onChange={(e) => setMergedDoc(e.target.value)}
                />
              </div>

              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" onClick={() => setStage(3)}>
                  <ChevronLeft className="size-4 mr-1" /> Back
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    disabled
                    title="Deferred — copy to Overleaf to export PDF"
                  >
                    Generate PDF
                  </Button>
                  <Button onClick={handleCreateApp}>
                    Create application
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── Stage 5: Done ── */}
          {stage === 5 && (
            <div className="flex flex-col items-center justify-center py-12 text-center gap-4">
              <CheckCircle className="size-12 text-emerald-500" />
              <h3 className="text-lg font-semibold">
                Application form opened
              </h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                Close this drawer to continue filling out your application.
                The position and company have been pre-filled.
              </p>
              <Button variant="outline" onClick={onClose}>
                Close wizard
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
