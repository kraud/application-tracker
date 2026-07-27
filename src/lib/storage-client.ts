import { createClient } from "@/lib/supabase/client";

const BUCKET = "job-documents";

function filePath(
  userId: string,
  appId: string,
  kind: "cv" | "cover_letter",
): string {
  return `${userId}/${appId}/${kind}.pdf`;
}

export async function uploadApplicationFile(
  userId: string,
  appId: string,
  kind: "cv" | "cover_letter",
  file: File,
): Promise<string> {
  const path = filePath(userId, appId, kind);
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
  return path;
}

export async function deleteApplicationFile(
  userId: string,
  appId: string,
  kind: "cv" | "cover_letter",
): Promise<void> {
  const path = filePath(userId, appId, kind);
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
