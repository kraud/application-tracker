import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "job-documents";

/**
 * Removes all CV files for a user's CV entry.
 * Path pattern: {userId}/cvs/{cvId}.*
 * Uses the service-role admin client to tolerate missing files.
 */
export async function removeCvFiles(
  userId: string,
  cvId: string,
): Promise<void> {
  const admin = createAdminClient();
  const prefix = `${userId}/cvs/${cvId}`;

  const { data } = await admin.storage.from(BUCKET).list(prefix, {
    search: cvId,
  });
  if (data?.length) {
    await admin.storage
      .from(BUCKET)
      .remove(data.map((f) => `${userId}/cvs/${f.name}`));
  }
}

/**
 * Returns the storage path for a CV file.
 * Pattern: {userId}/cvs/{cvId}.{ext}
 */
export function cvFilePath(
  userId: string,
  cvId: string,
  ext: string,
): string {
  return `${userId}/cvs/${cvId}.${ext}`;
}
