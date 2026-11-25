import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Environment for the E2E run. It only ever targets a local Supabase: the suite
 * deletes data, and `.env.local` points at the production project.
 */

const envFile = path.resolve(__dirname, "../../../.env.playwright");
// Variables already set in the shell win over the file.
if (existsSync(envFile)) process.loadEnvFile(envFile);

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`E2E: ${name} is not set. See "Testing" in README.md.`);
  }
  return value;
}

export const SUPABASE_URL = required("NEXT_PUBLIC_SUPABASE_URL");

if (!["127.0.0.1", "localhost"].includes(new URL(SUPABASE_URL).hostname)) {
  throw new Error(
    `E2E: refusing to run against ${SUPABASE_URL}. Only a local Supabase is allowed.`,
  );
}

export const ANON_KEY = required("NEXT_PUBLIC_SUPABASE_ANON_KEY");
export const SERVICE_ROLE_KEY = required("SUPABASE_SERVICE_ROLE_KEY");
export const EMAIL = required("E2E_USER_EMAIL");
export const PASSWORD = required("E2E_USER_PASSWORD");

// Not the dev port, so `npm run dev` can keep running.
export const PORT = 3101;
export const BASE_URL = `http://localhost:${PORT}`;
export const AUTH_STATE = path.resolve(__dirname, "../../../test-results/.auth/user.json");

/** Everything the app server reads, so nothing falls through to `.env.local`. */
export const SERVER_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY,
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  CV_SUGGESTION_MODE: "mock",
  OPENCODE_API_KEY: "",
};
