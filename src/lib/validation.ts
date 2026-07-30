import { z } from "zod";

export const APPLICATION_STATUSES = [
  "Wishlist",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
  "Archived",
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
  Archived: { badge: "bg-slate-200 text-slate-600", label: "Archived" },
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

export function uniqueCompanies(apps: { company: string }[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of apps) {
    const c = a.company.trim();
    if (c && !seen.has(c)) { seen.add(c); out.push(c); }
  }
  return [...out].sort((x, y) => x.localeCompare(y, undefined, { sensitivity: "base" }));
}
export const CV_FORMATS = ["pdf", "latex"] as const;
export type CvFormat = (typeof CV_FORMATS)[number];

export const cvInputSchema = z.object({
  title: z.string().min(1, "Title is required"),
  format: z.enum(CV_FORMATS),
  source: z.string().optional().nullable(),
});
export type CvInput = z.infer<typeof cvInputSchema>;

export interface Cv {
  id: string;
  user_id: string;
  title: string;
  format: CvFormat;
  file_path: string;
  source: string | null;
  created_at: string;
  updated_at: string;
}

export const suggestionSchema = z.object({
  current: z.string(),
  suggested: z.string(),
  rationale: z.string().optional(),
});
export type Suggestion = z.infer<typeof suggestionSchema>;

export const suggestionResponseSchema = z.object({
  suggestions: z.array(suggestionSchema).max(40),
  meta: z.object({
    positionTitle: z.string(),
    company: z.string(),
  }),
});
export type SuggestionResponse = z.infer<typeof suggestionResponseSchema>;

export interface UiSuggestion {
  id: string;
  current: string;
  suggested: string;
  rationale?: string;
  accepted: boolean;
  editedSuggested: string;
}
