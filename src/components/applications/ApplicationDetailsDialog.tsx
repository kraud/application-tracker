"use client";

import { FileText, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { STATUS_VARIANT, type Application } from "@/lib/validation";

interface ApplicationDetailsDialogProps {
  /** The application to show. `null` keeps the dialog closed. */
  application: Application | null;
  onClose: () => void;
  onEdit: (application: Application) => void;
  onFileClick: (appId: string, kind: "cv" | "cover_letter") => void;
}

const linkClasses = "underline underline-offset-3 hover:text-muted-foreground";

function Detail({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "sm:col-span-2")}>
      <dt className="text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="break-words">
        {children || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

export function ApplicationDetailsDialog({
  application: app,
  onClose,
  onEdit,
  onFileClick,
}: ApplicationDetailsDialogProps) {
  return (
    <Dialog open={app !== null} onOpenChange={(open) => !open && onClose()}>
      {app && (
        <DialogContent className="max-h-[85vh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto p-6 sm:max-w-2xl">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg leading-snug font-semibold break-words">
              {app.position_title}
            </DialogTitle>
            <DialogDescription className="break-words">{app.company}</DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Detail label="Status">
              <span
                className={cn(
                  "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium",
                  STATUS_VARIANT[app.status].badge,
                )}
              >
                {STATUS_VARIANT[app.status].label}
              </span>
            </Detail>
            <Detail label="Applied">{app.applied_date}</Detail>
            <Detail label="Follow-up">{app.follow_up_date}</Detail>
            <Detail label="Contact person">{app.contact_name}</Detail>
            <Detail label="Contact email">
              {app.contact_email && (
                <a className={linkClasses} href={`mailto:${app.contact_email}`}>
                  {app.contact_email}
                </a>
              )}
            </Detail>
            <Detail label="Job URL" wide>
              {/* Only web addresses become links: the field accepts any URL scheme. */}
              {app.job_url && /^https?:\/\//i.test(app.job_url) ? (
                <a className={linkClasses} href={app.job_url} target="_blank" rel="noreferrer">
                  {app.job_url}
                </a>
              ) : (
                app.job_url
              )}
            </Detail>
            <Detail label="Notes" wide>
              {app.notes && <p className="whitespace-pre-wrap">{app.notes}</p>}
            </Detail>
            <Detail label="Files" wide>
              {(app.cv_file_path || app.cover_letter_file_path) && (
                <div className="flex flex-wrap gap-2">
                  {app.cv_file_path && (
                    <Button variant="outline" size="sm" onClick={() => onFileClick(app.id, "cv")}>
                      <FileText />
                      Open CV
                    </Button>
                  )}
                  {app.cover_letter_file_path && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onFileClick(app.id, "cover_letter")}
                    >
                      <FileText />
                      Open cover letter
                    </Button>
                  )}
                </div>
              )}
            </Detail>
          </dl>

          <DialogFooter className="-mx-6 -mb-6 px-6">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => onEdit(app)}>
              <Pencil />
              Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
