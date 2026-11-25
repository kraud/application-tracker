import type { Application } from "@/lib/validation";

export function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "app-1",
    user_id: "user-1",
    company: "Globex",
    position_title: "Backend Engineer",
    job_url: null,
    applied_date: "2026-11-02",
    status: "Applied",
    follow_up_date: null,
    contact_name: null,
    contact_email: null,
    notes: null,
    cv_file_path: null,
    cover_letter_file_path: null,
    created_at: "2026-11-02T10:00:00Z",
    updated_at: "2026-11-02T10:00:00Z",
    ...overrides,
  };
}
