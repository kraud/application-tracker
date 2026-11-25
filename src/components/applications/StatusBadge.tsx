"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  APPLICATION_STATUSES,
  STATUS_VARIANT,
  type ApplicationStatus,
} from "@/lib/validation";

export function StatusBadge({
  value,
  onChange,
  className,
  saving = false,
  label,
}: {
  value: ApplicationStatus;
  onChange?: (next: ApplicationStatus) => void;
  className?: string;
  /** The shown status is not stored yet. */
  saving?: boolean;
  label?: string;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <Select
        value={value}
        onValueChange={(v) => onChange?.(v as ApplicationStatus)}
        disabled={!onChange || saving}
      >
        <SelectTrigger
          aria-label={label}
          className={cn(
            "h-auto w-auto gap-1 rounded-full border-0 px-2.5 py-0.5 text-xs font-medium",
            STATUS_VARIANT[value].badge,
            className,
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {APPLICATION_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {STATUS_VARIANT[s].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* The slot keeps its width, so the column does not jump. */}
      <span className="inline-flex size-3.5 shrink-0">
        {saving && (
          <span role="status" aria-label="Saving status">
            <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
          </span>
        )}
      </span>
    </div>
  );
}
