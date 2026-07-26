"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
}: {
  value: ApplicationStatus;
  onChange?: (next: ApplicationStatus) => void;
  className?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange?.(v as ApplicationStatus)}
      disabled={!onChange}
    >
      <SelectTrigger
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
  );
}
