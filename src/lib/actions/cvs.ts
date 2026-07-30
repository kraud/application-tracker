"use server";

import { revalidatePath } from "next/cache";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { cvInputSchema, type CvInput, type Cv } from "@/lib/validation";
import { removeCvFiles } from "@/lib/cv-storage";

const SOURCE_MAX_CHARS = 200_000;

export async function listCvs(): Promise<Cv[]> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("cvs")
    .select("id, title, format, file_path, source, created_at, updated_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Cv[];
}

export async function listLatexCvs(): Promise<Cv[]> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("cvs")
    .select("id, title, format, file_path, source, created_at, updated_at")
    .eq("user_id", user.id)
    .eq("format", "latex")
    .order("created_at", { ascending: false });

  if (error) throw error;
  // Defensive: exclude rows with null/empty source
  return ((data ?? []) as Cv[]).filter((cv) => !!cv.source);
}

export async function getLatexCvCount(): Promise<number> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { count, error } = await supabase
    .from("cvs")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("format", "latex");

  if (error) throw error;
  // Defensive: only count rows that would pass the source filter
  // We can't do that with a head count, so we fetch the source column too
  const { data } = await supabase
    .from("cvs")
    .select("source")
    .eq("user_id", user.id)
    .eq("format", "latex");

  return (data ?? []).filter((r) => !!r.source).length;
}

export async function getLatexSource(
  cvId: string,
): Promise<{ source: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("cvs")
    .select("format, source")
    .eq("id", cvId)
    .eq("user_id", user.id)
    .single();

  if (error || !data) throw new Error("CV not found");
  if (data.format !== "latex") throw new Error("Not a LaTeX CV");
  if (!data.source) throw new Error("No LaTeX source available");

  return { source: data.source };
}

export async function createCv(
  input: CvInput,
): Promise<{ id: string }> {
  const parsed = cvInputSchema.parse(input);
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Enforce source cap
  if (parsed.source && parsed.source.length > SOURCE_MAX_CHARS) {
    throw new Error("LaTeX source too large");
  }

  const { data, error } = await supabase
    .from("cvs")
    .insert({
      user_id: user.id,
      title: parsed.title,
      format: parsed.format,
      file_path: "", // filled by client after upload
      source: parsed.source ?? null,
    })
    .select("id")
    .single();

  if (error) throw error;
  revalidatePath("/dashboard/cvs");
  return { id: data.id };
}

export async function updateCv(
  cvId: string,
  input: Partial<CvInput> & { file_path?: string },
): Promise<void> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Validate partial input
  const partial: Record<string, unknown> = {};
  if (input.title !== undefined) partial.title = input.title;
  if (input.format !== undefined) partial.format = input.format;
  if (input.source !== undefined) {
    if (input.source && input.source.length > SOURCE_MAX_CHARS) {
      throw new Error("LaTeX source too large");
    }
    partial.source = input.source;
  }
  if (input.file_path !== undefined) partial.file_path = input.file_path;

  const { error } = await supabase
    .from("cvs")
    .update(partial)
    .eq("id", cvId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/dashboard/cvs");
}

export async function deleteCv(cvId: string): Promise<void> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Delete from storage first (tolerate missing), then from DB
  await removeCvFiles(user.id, cvId).catch(() => {});

  const { error } = await supabase
    .from("cvs")
    .delete()
    .eq("id", cvId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/dashboard/cvs");
}
