import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "job-documents";

/**
 * Removes all files under {userId}/{appId}/ in the job-documents bucket.
 * Uses the service-role admin client because Storage RLS can't take
 * an auth uid inside a server action when files must be removed
 * regardless of any single caller. Tolerates missing files.
 */
export async function removeApplicationFiles(
  userId: string,
  appId: string,
): Promise<void> {
  const admin = createAdminClient();
  const prefix = `${userId}/${appId}/`;

  const { data } = await admin.storage.from(BUCKET).list(prefix);
  if (data?.length) {
    await admin.storage
      .from(BUCKET)
      .remove(data.map((f) => `${prefix}${f.name}`));
  }
}

/**
 * Returns the storage path for a file owned by a user's application.
 */
export function filePath(
  userId: string,
  appId: string,
  kind: "cv" | "cover_letter",
): string {
  return `${userId}/${appId}/${kind}.pdf`;
}
