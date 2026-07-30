"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";

/**
 * Copies a CV file from the library into an application's folder.
 * Path: {userId}/cvs/{cvId}.{ext} → {userId}/{appId}/{kind}.pdf
 */
export async function copyCvToApplication(
  cvId: string,
  appId: string,
): Promise<string> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch the CV record to get file_path and format
  const { data: cv, error: cvError } = await supabase
    .from("cvs")
    .select("id, format, file_path")
    .eq("id", cvId)
    .eq("user_id", user.id)
    .single();

  if (cvError || !cv) throw new Error("CV not found");

  const admin = createAdminClient();
  const destPath = `${user.id}/${appId}/cv.pdf`;

  // If it's a PDF CV, copy directly. If LaTeX, we can't copy to PDF.
  if (cv.format === "pdf") {
    // Download from source path, upload to dest
    const { data: blob, error: dlError } = await admin.storage
      .from("job-documents")
      .download(cv.file_path);

    if (dlError || !blob) throw new Error("Could not read CV file");

    const { error: upError } = await admin.storage
      .from("job-documents")
      .upload(destPath, blob, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (upError) throw upError;
  } else {
    // For LaTeX CVs, we don't have a PDF to copy — the user must
    // compile it externally. Store the source path as a reference.
    // For now, upload an empty placeholder so the path exists.
    const { error: upError } = await admin.storage
      .from("job-documents")
      .upload(destPath, new Blob([], { type: "application/pdf" }), {
        contentType: "application/pdf",
        upsert: true,
      });

    if (upError) throw upError;
  }

  revalidatePath("/dashboard");
  return destPath;
}
