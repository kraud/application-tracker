import { createClient } from "@/lib/supabase/client";

const BUCKET = "job-documents";

function cvFilePath(
  userId: string,
  cvId: string,
  ext: string,
): string {
  return `${userId}/cvs/${cvId}.${ext}`;
}

export async function uploadCvFile(
  userId: string,
  cvId: string,
  format: "pdf" | "latex",
  file: File,
): Promise<string> {
  const ext = format === "latex" ? "tex" : "pdf";
  const path = cvFilePath(userId, cvId, ext);
  const supabase = createClient();
  const contentType =
    format === "latex" ? "text/x-tex" : "application/pdf";
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType, upsert: true });
  if (error) throw error;
  return path;
}

export async function deleteCvFile(
  userId: string,
  cvId: string,
  ext: string,
): Promise<void> {
  const path = cvFilePath(userId, cvId, ext);
  const supabase = createClient();
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}

export async function getCurrentUserId(): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user.id;
}
