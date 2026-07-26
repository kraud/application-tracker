import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client — SERVER ONLY.
 * Never import this in a Client Component.
 * Used exclusively for storage orphan-clean in the delete server action.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
