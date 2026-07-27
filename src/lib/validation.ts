import { z } from "zod";

export const APPLICATION_STATUSES = [
  "Wishlist",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_VARIANT: Record<
  ApplicationStatus,
  { badge: string; label: string }
> = {
  Wishlist: { badge: "bg-slate-100 text-slate-800", label: "Wishlist" },
  Applied: { badge: "bg-blue-100 text-blue-800", label: "Applied" },
  Interviewing: { badge: "bg-amber-100 text-amber-800", label: "Interviewing" },
  Offer: { badge: "bg-emerald-100 text-emerald-800", label: "Offer" },
  Rejected: { badge: "bg-rose-100 text-rose-800", label: "Rejected" },
};

export const applicationInputSchema = z.object({
  company: z.string().min(1, "Company is required"),
  positionTitle: z.string().min(1, "Position is required"),
  jobUrl: z.string().url().or(z.literal("")).optional(),
  status: z.enum(APPLICATION_STATUSES),
  appliedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
    .optional(),
  followUpDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
    .or(z.literal(""))
    .optional(),
  contactName: z.string().optional(),
  contactEmail: z.string().email().or(z.literal("")).optional(),
  notes: z.string().optional(),
  cvFilePath: z.string().nullable().optional(),
  coverLetterFilePath: z.string().nullable().optional(),
});

export type ApplicationInput = z.infer<typeof applicationInputSchema>;

export interface Application {
  id: string;
  user_id: string;
  company: string;
  position_title: string;
  job_url: string | null;
  applied_date: string;
  status: ApplicationStatus;
  follow_up_date: string | null;
  contact_name: string | null;
  contact_email: string | null;
  notes: string | null;
  cv_file_path: string | null;
  cover_letter_file_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationMetrics {
  total: number;
  interviewing: number;
  offer: number;
  pendingFollowups: number;
}
