"use server";

import { revalidatePath } from "next/cache";
import { createClient as createServerClient } from "@/lib/supabase/server";
import {
  applicationInputSchema,
  type ApplicationInput,
  type Application,
  type ApplicationMetrics,
} from "@/lib/validation";
import { removeApplicationFiles } from "@/lib/storage";

export async function createApplication(
  input: ApplicationInput,
): Promise<{ id: string }> {
  const parsed = applicationInputSchema.parse(input);
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .insert({
      user_id: user.id,
      company: parsed.company,
      position_title: parsed.positionTitle,
      job_url: parsed.jobUrl || null,
      status: parsed.status,
      applied_date: parsed.appliedDate || new Date().toISOString().slice(0, 10),
      follow_up_date: parsed.followUpDate || null,
      contact_name: parsed.contactName || null,
      contact_email: parsed.contactEmail || null,
      notes: parsed.notes || null,
      cv_file_path: parsed.cvFilePath ?? null,
      cover_letter_file_path: parsed.coverLetterFilePath ?? null,
    })
    .select("id")
    .single();

  if (error) throw error;
  revalidatePath("/dashboard");
  return { id: data.id };
}

export async function updateApplication(
  id: string,
  input: Partial<ApplicationInput>,
): Promise<void> {
  const parsed = applicationInputSchema.partial().parse(input);
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const update: Record<string, unknown> = {};
  if (parsed.company !== undefined) update.company = parsed.company;
  if (parsed.positionTitle !== undefined)
    update.position_title = parsed.positionTitle;
  if (parsed.jobUrl !== undefined)
    update.job_url = parsed.jobUrl || null;
  if (parsed.status !== undefined) update.status = parsed.status;
  if (parsed.appliedDate !== undefined)
    update.applied_date = parsed.appliedDate;
  if (parsed.followUpDate !== undefined)
    update.follow_up_date = parsed.followUpDate || null;
  if (parsed.contactName !== undefined)
    update.contact_name = parsed.contactName || null;
  if (parsed.contactEmail !== undefined)
    update.contact_email = parsed.contactEmail || null;
  if (parsed.notes !== undefined) update.notes = parsed.notes || null;
  if (parsed.cvFilePath !== undefined) update.cv_file_path = parsed.cvFilePath;
  if (parsed.coverLetterFilePath !== undefined) update.cover_letter_file_path = parsed.coverLetterFilePath;

  if (Object.keys(update).length === 0) return;

  const { error } = await supabase
    .from("applications")
    .update(update)
    .eq("id", id);

  if (error) throw error;
  revalidatePath("/dashboard");
}

export async function deleteApplication(id: string): Promise<void> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Orphan-clean storage files before deleting the DB row
  await removeApplicationFiles(user.id, id);

  const { error } = await supabase
    .from("applications")
    .delete()
    .eq("id", id);

  if (error) throw error;
  revalidatePath("/dashboard");
}

export async function getSignedApplicationFile(
  id: string,
  kind: "cv" | "cover_letter",
): Promise<{ url: string }> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const path = `${user.id}/${id}/${kind}.pdf`;
  const { data, error } = await supabase.storage
    .from("job-documents")
    .createSignedUrl(path, 60);

  if (error || !data?.signedUrl) throw new Error("File not found");
  return { url: data.signedUrl };
}

export async function getApplicationMetrics(): Promise<ApplicationMetrics> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .select("status, follow_up_date");

  if (error) throw error;

  const rows = data ?? [];
  const t = new Date().toISOString().slice(0, 10);

  return {
    total: rows.length,
    interviewing: rows.filter((r) => r.status === "Interviewing").length,
    offer: rows.filter((r) => r.status === "Offer").length,
    pendingFollowups: rows.filter(
      (r) =>
        r.follow_up_date &&
        r.follow_up_date <= t &&
        r.status !== "Offer" &&
        r.status !== "Rejected",
    ).length,
  };
}

export async function getApplications(): Promise<Application[]> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Application[];
}
