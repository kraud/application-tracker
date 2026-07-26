# Product Goals & Requirements Document

## 1. Project Goal
Build a lightweight, production-grade Job Application Tracking System (JATS) as a personal project showcase. The application enables users to track job applications, monitor status updates, and attach small PDF files (custom CVs/Cover Letters).

## 2. Core Constraints
- **Cost:** Must run 100% on free-tier infrastructure.
- **Scale:** Personal showcase (single-user / low-volume multi-user).
- **Quality:** Clean, modern code adhering to current industry standards.

## 3. Primary Actor
- **Job Seeker / Candidate:** Main user managing application pipelines and documents.

## 4. Feature Requirements & Use Cases

### UC-1: Authentication
- **UC-1.1:** Sign up or log in using email/password or Google OAuth.
- **UC-1.2:** Session persistence and secure logout.

### UC-2: Application Management (CRUD)
- **UC-2.1 Create:** Add a new job application record containing:
  - Position Title (Required)
  - Company Name (Required)
  - Job Listing URL
  - Application Date (Defaults to today)
  - Application Status (*Wishlist, Applied, Interviewing, Offer, Rejected*)
  - Follow-up Date
  - Contact Person (Name & Email)
  - Notes / Job Description Snapshot
- **UC-2.2 Read:** - View applications in a scannable table view with status-based filtering and search.
  - View application details in a drawer or detail panel.
- **UC-2.3 Update:** Edit any field of an existing application.
- **UC-2.4 Delete:** Remove an application record (with confirmation prompt).

### UC-3: Document Management (Small PDF Storage)
- **UC-3.1:** Attach up to two PDF files per application record (Tailored CV, Cover Letter).
- **UC-3.2:** Limit file size to ≤ 5MB per file.
- **UC-3.3:** Securely preview or download stored files directly from the UI.
- **UC-3.4:** **Guaranteed** delete: orphan-clean storage objects for the record, **then** delete the DB row in the same server action. Idempotent — missing storage files are not an error.

### UC-4: Dashboard & Metrics
- **UC-4.1:** High-level metrics bar showing four stat cards with exact SQL semantics:
  - **Total Applications** — `count(*)` over the user's rows, all statuses.
  - **Active Interviews** — `count(*) WHERE status = 'Interviewing'`.
  - **Offers Received** — `count(*) WHERE status = 'Offer'`.
  - **Pending Follow-ups** ("Actions Due") — `count(*) WHERE follow_up_date IS NOT NULL AND follow_up_date <= CURRENT_DATE AND status NOT IN ('Offer','Rejected')`. Once an app is Offer or Rejected it stops counting as a follow-up, even if a date is set.
