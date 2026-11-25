"use client";

import { useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** How long the pointer rests on a cut-off label before the full text shows. */
const HOVER_DELAY_MS = 600;

/**
 * One line of text that ends in an ellipsis when it exceeds the width given by
 * `className`, and then shows in full on hover or keyboard focus.
 */
export function TruncatedText({
  text,
  className,
  onClick,
}: {
  text: string;
  className?: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        const el = ref.current;
        setOpen(next && !!el && el.scrollWidth > el.clientWidth);
      }}
    >
      <TooltipTrigger
        ref={ref as React.Ref<HTMLButtonElement>}
        delay={HOVER_DELAY_MS}
        onClick={onClick}
        className={cn(
          "block truncate text-left",
          onClick && "cursor-pointer rounded-sm hover:underline",
          className,
        )}
        render={onClick ? <button type="button" /> : <span />}
      >
        {text}
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
