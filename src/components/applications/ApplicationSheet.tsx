"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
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

interface ApplicationSheetProps {
  open: boolean;
  editing: Application | null;
  onClose: () => void;
  onSave: (input: ApplicationInput) => Promise<void>;
}

export function ApplicationSheet({
  open,
  editing,
  onClose,
  onSave,
}: ApplicationSheetProps) {
  const form = useForm<ApplicationInput>({
    resolver: zodResolver(applicationInputSchema),
    defaultValues: {
      company: "",
      positionTitle: "",
      jobUrl: "",
      status: "Applied",
      appliedDate: new Date().toISOString().slice(0, 10),
      followUpDate: "",
      contactName: "",
      contactEmail: "",
      notes: "",
    },
  });

  useEffect(() => {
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
    await onSave(input);
    onClose();
  };

  const isSubmitting = form.formState.isSubmitting;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full max-w-[680px] p-0 gap-0">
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
                      <Input placeholder="e.g. Stripe" {...field} />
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

            {/* File upload zones (Phase 4 wires actual upload) */}
            <div className="grid grid-cols-2 gap-5 mt-5">
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] text-muted-foreground font-medium">
                  CV / Resume (PDF)
                </span>
                <div className="flex items-center justify-center rounded-lg border-2 border-dashed border-border p-4 text-[13px] text-muted-foreground cursor-pointer hover:border-accent transition-colors">
                  Click to upload or drag and drop
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] text-muted-foreground font-medium">
                  Cover Letter (PDF)
                </span>
                <div className="flex items-center justify-center rounded-lg border-2 border-dashed border-border p-4 text-[13px] text-muted-foreground cursor-pointer hover:border-accent transition-colors">
                  Click to upload or drag and drop
                </div>
              </div>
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
