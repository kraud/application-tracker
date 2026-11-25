import { createClient } from "@supabase/supabase-js";
import { EMAIL, PASSWORD, SERVICE_ROLE_KEY, SUPABASE_URL } from "./env";

const BUCKET = "job-documents";

export const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function ensureTestUser(): Promise<string> {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const existing = data.users.find((u) => u.email === EMAIL);
  if (existing) return existing.id;

  const created = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  return created.data.user.id;
}

export async function ensureBucket(): Promise<void> {
  const { data } = await admin.storage.getBucket(BUCKET);
  if (data) return;
  const { error } = await admin.storage.createBucket(BUCKET, { public: false });
  if (error) throw error;
}

async function listFiles(prefix: string): Promise<string[]> {
  const { data, error } = await admin.storage.from(BUCKET).list(prefix);
  if (error) throw error;
  const nested = await Promise.all(
    data.map((entry) => {
      const path = `${prefix}/${entry.name}`;
      // Folders have no id.
      return entry.id ? [path] : listFiles(path);
    }),
  );
  return nested.flat();
}

/** Removes the test user's rows and files. Other local users are untouched. */
export async function resetUserData(userId: string): Promise<void> {
  for (const table of ["applications", "cvs"]) {
    const { error } = await admin.from(table).delete().eq("user_id", userId);
    if (error) throw error;
  }
  const files = await listFiles(userId);
  if (files.length > 0) {
    const { error } = await admin.storage.from(BUCKET).remove(files);
    if (error) throw error;
  }
}

export interface SeedApplication {
  company: string;
  position_title: string;
  status?: string;
  applied_date?: string;
  follow_up_date?: string;
  job_url?: string;
  contact_name?: string;
  contact_email?: string;
  notes?: string;
}

export async function seedApplication(userId: string, app: SeedApplication): Promise<string> {
  const { data, error } = await admin
    .from("applications")
    .insert({ user_id: userId, ...app })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function getApplicationRows(userId: string) {
  const { data, error } = await admin.from("applications").select("*").eq("user_id", userId);
  if (error) throw error;
  return data;
}

export async function seedLatexCv(userId: string, title: string, source: string): Promise<void> {
  const { error } = await admin
    .from("cvs")
    .insert({ user_id: userId, title, format: "latex", file_path: "", source });
  if (error) throw error;
}
