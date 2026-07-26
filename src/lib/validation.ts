export type ApplicationStatus =
  | "Wishlist"
  | "Applied"
  | "Interviewing"
  | "Offer"
  | "Rejected";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "Wishlist",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
];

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
