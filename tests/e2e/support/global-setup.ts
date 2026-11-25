import { ensureBucket, ensureTestUser, resetUserData } from "./db";

export default async function globalSetup() {
  try {
    await ensureBucket();
    await resetUserData(await ensureTestUser());
  } catch (cause) {
    throw new Error("E2E: local Supabase is not ready. Run `supabase start` first.", { cause });
  }
}
