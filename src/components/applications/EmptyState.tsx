import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({ onNew }: { onNew?: () => void }) {
  return (
    <div className="rounded-xl border border-border bg-card px-6 py-12 text-center text-muted-foreground">
      <div className="mx-auto mb-4 size-12 opacity-40">
        <Plus className="size-12" strokeWidth={1.2} />
      </div>
      <h3 className="mb-1.5 text-base text-foreground">No applications yet</h3>
      <p className="mb-5 text-sm">
        Start tracking your job search by adding your first application.
      </p>
      <Button onClick={onNew}>Add Application</Button>
    </div>
  );
}
