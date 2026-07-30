# Custom LaTeX CV — ATS Keyword Matching Workflow

> **This file is the deliverable.** Its sole concrete action is to be copied to `.context/custom_latex_plan.md` verbatim (see **Approach §0**). It is an execution-spec for a future implementation of the feature; no working-tree changes of any other kind are part of this plan's scope. Beyond the requirements I confirmed via repo exploration, every load-bearing choice below is resolved.

---

## Context

The platform is a single-user JATS: a Next.js 16 App Router app backed by Supabase (Postgres + Auth + private Storage), shadcn/ui + Tailwind v4, react-hook-form + zod, and server actions. Today every application is created via a right-hand `Sheet` drawer (`src/components/applications/ApplicationSheet.tsx`); each application stores up to two throwaway PDFs (CV + cover letter) at `{user_id}/{app_id}/{kind}.pdf` in the private `job-documents` bucket. There is **no** concept of a reusable, uploaded CV — every application re-uploads a fresh PDF.

The ask: a new way to create an application where, instead of uploading a fresh PDF, the user (1) points the platform at a job offer (link or pasted text), (2) picks one previously-uploaded **LaTeX** CV, (3) lets an LLM propose per-change "old → new" edits to match the offer's keywords for ATS fit, (4) accepts/edits/rejects those changes, (5) receives the edited LaTeX source to copy into their LaTeX exporter (Overleaf), and (6) lands in the existing regular application form with position/company pre-filled from the offer. This requires three new "initial conditions" the platform does not yet have — a reusable CV library (LaTeX + PDF, 0..n entries, each id+title) and the option to pick a stored CV when creating an application instead of re-uploading.

End state: a second application-creation entry point ("Custom CV (LaTeX)") available only when ≥1 LaTeX CV exists, backed by a side-panel suggestion wizard, driven by the free OpenCode Zen "Big Pickle" LLM, that funnels into the existing regular form. True in-platform LaTeX→PDF export is deferred (feasibility report in **PDF Generation & step 5.i**); the shipped path is copy-to-clipboard → Overleaf.

---

## Approach

### 0. Deliverable action (this plan is not a code change)

Copy this file to `.context/custom_latex_plan.md`. No other files are touched, no commands run. The rest of this document is the spec that file carries — to be "refined and implemented at a later date."

A working HTML prototype demonstrating every UI element described below exists at `prototype/job-tracker-dashboard.html` — open it in a browser to see the split-button, wizard stages, CV cards, responsive breakpoints, and drawer interactions in action. The prototype is a single-file React+Babel HTML page with inline CSS; all CSS class names and component structures referenced in this plan are present there.

The remaining steps (1–9) are the **future implementation** spec, grouped by behavior. They are written so a later implementer executes them in order with zero design decisions.

### 1. Reusable CV library — data model & storage (foundational; enables b and c)

**1.1 New table `public.cvs`** (Supabase migration `supabase/migrations/YYYYMMDDHHMMSS_create_cvs_table.sql`):

```sql
CREATE TYPE cv_format AS ENUM ('pdf', 'latex');

CREATE TABLE public.cvs (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title       TEXT NOT NULL,
  format      cv_format NOT NULL,
  file_path   TEXT NOT NULL,           -- storage object path under user_id/
  source      TEXT,                     -- LaTeX source text (NULL for pdf-format rows)
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_cvs_user ON public.cvs (user_id);

ALTER TABLE public.cvs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users access own cvs"
  ON public.cvs FOR ALL
  USING (auth.uid() = user_id);

-- updated_at trigger already exists as public.set_updated_at(); add a cv-bound trigger:
CREATE TRIGGER cvs_set_updated_at
  BEFORE UPDATE ON public.cvs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

Decisions baked in:
- `source` stores the raw LaTeX text in-column so the LLM path never needs a Storage read; only the PDF-format rows are pure object-storage. This mirrors the user's initial conditions (LaTeX CVs hold editable text, PDF CVs are opaque blobs).
- Reuse the existing `public.set_updated_at()` function (confirmed present in `supabase/migrations/20240726000000_initial_schema.sql:48`); do not redefine it.
- File extension is constrained in app code, not in DB, to stay format-flexible.

**1.2 Storage.** Reuse the existing private `job-documents` bucket with a new folder pattern `cvs/{user_id}/{cv_id}.{ext}` (keeps the user-folder RLS policies already defined for that bucket: `storage.foldername(name))[1]` checks the *first* segment — **unverified that `cvs/` prefix survives the existing policy** which asserts `(storage.foldername(name))[1] = auth.uid()::text`. The existing policies key on the *top-level* folder being the user id. Implementer must verify Supabase's `storage.foldername` index convention and either (a) add `cvs/{user_id}/...`-shaped policies for the bucket, or (b) store at `{user_id}/cvs/{cv_id}.{ext}` so the first segment is still the user id and the existing policies apply unchanged. **Default: option (b)** — path becomes `{user_id}/cvs/{cv_id}.{ext}`, existing RLS policies keep working, no new storage policies needed. Fallback: if `storage.foldername` returns `cvs` as `[1]` and the user-id assertion breaks, add a `bucket_id='job-documents' AND (storage.foldername(name))[1] = 'cvs' AND (storage.foldername(name))[2] = auth.uid()::text` SELECT/INSERT/DELETE policy triplet.)
- Allowed MIME types for `cvs`: `application/pdf` and `text/x-tex` (plus `application/octet-stream` as browsers often send `.tex` files under this). Enforce ≤5MB in app code to match the existing `MAX_FILE_SIZE = 5_242_880` convention (`src/components/applications/ApplicationSheet.tsx:119`).

**1.3 Client/server helpers** (new files mirroring the existing `storage-client.ts` / `storage.ts` split):
- `src/lib/cv-storage-client.ts` (browser, uses `createClient` from `src/lib/supabase/client.ts`): `uploadCvFile(userId, cvId, format, file): Promise<string>`, `deleteCvFile(userId, cvId, ext)`, reuse `getCurrentUserId()`.
- `src/lib/cv-storage.ts` (server, uses `createAdminClient` from `src/lib/supabase/admin.ts`): `removeCvFiles(userId, cvId, ext)` orphan-clean, mirroring `removeApplicationFiles` in `src/lib/storage.ts`.

### 2. CV library — server actions & types

New file `src/lib/actions/cvs.ts` (parallel of `src/lib/actions/applications.ts`), all `"use server"` and authenticated via `createServerClient()` + `supabase.auth.getUser()` exactly as the existing actions do (`src/lib/actions/applications.ts:14-47` patterns):

- `listCvs(): Promise<Cv[]>` — `select("id, title, format, file_path, created_at, updated_at")`, order `created_at desc`. (Do NOT bulk-return `source`; fetch per-id on demand to keep the list payload small.)
- `listLatexCvs(): Promise<Cv[]>` — `.eq('format','latex')`. Used to gate the entry point (step 0) and the CV picker (step 2). Only rows with `format='latex'` and a non-null `source` are returned.
- `getLatexSource(cvId): Promise<{ source: string }>` — returns the in-column LaTeX. Throws if `format != 'latex'` or missing.
- `createCv(input: CvInput): Promise<{ id: string }>` — inserts row; uploading the file itself is a client concern so `source` for LaTeX can be set here from the request (see edge handling).
- `updateCv(cvId, input: Partial<CvInput>): Promise<void>`
- `deleteCv(cvId): Promise<void>` — orphan-clean storage then delete row, reusing the `removeApplicationFiles` ordering convention (storage first, DB row last, tolerate missing files) from `src/lib/storage.ts:11-24`.

Validation in `src/lib/validation.ts` (append, do not disturb `applicationInputSchema`):

```ts
export const CV_FORMATS = ["pdf", "latex"] as const;
export type CvFormat = (typeof CV_FORMATS)[number];

export const cvInputSchema = z.object({
  title: z.string().min(1, "Title is required"),
  format: z.enum(CV_FORMATS),
  // source presence is format-dependent; enforced in the action, not the schema:
  source: z.string().optional().nullable(),
});
export type CvInput = z.infer<typeof cvInputSchema>;

export interface Cv {
  id: string;
  user_id: string;
  title: string;
  format: CvFormat;
  file_path: string;
  source: string | null;
  created_at: string;
  updated_at: string;
}
```

Edge & failure handling:
- LaTeX upload: accept a `.tex` file; read it as text client-side (via `await file.text()`) and pass as `source`. Also upload the original file object for archival at `{user_id}/cvs/{cv_id}.tex`. If `source` would exceed a sane cap (e.g., 200KB) reject with toast "LaTeX source too large" — protects LLM context; **default cap 200,000 characters**, change later if the LLM context budget requires.
- PDF upload: no `source`; just store the object. `source` stays `NULL`.
- Empty/null `source` on a `latex` row in `listLatexCvs` → exclude (defensive).

### 3. CV library UI — a place to upload and manage CVs

This is the "somewhere else in the platform" the user assumes exists (`initial condition a`). Keep it minimal and visually consistent with the dashboard (`UI_DESIGN_SYSTEM.md` §2-B): neutral slate, 13px mono labels, rounded-xl cards.

- Route `src/app/(app)/dashboard/cvs/page.tsx` (protected automatically by the existing `proxy.ts` matcher? **No — verify**: `proxy.ts:40` matches `/dashboard` and `/dashboard/:path*`, so `/dashboard/cvs` **is** covered by the existing auth guard — confirm by re-reading before relying on it). Server Component fetches `listCvs()`; renders a client `DashboardCvsClient`. The CV Library page is a separate route rendered in the same layout shell — the `TopNav` persists across both Dashboard and CV Library screens.
- `src/components/cvs/DashboardCvsClient.tsx` (parallel of `DashboardClient.tsx`): a card grid of CVs using `grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))` (responsive, collapses to 1-col at 640px). Each card shows title, format badge, file name, and a delete button.
  - **Format badges**: two distinct styles — `badge-latex` (neutral bg, dark fg, `font-mono`, e.g. `bg-slate-100 text-slate-900`) and `badge-pdf` (neutral bg, muted fg, `font-mono`). These are separate CSS classes, not variants of the status badges.
  - **Delete action**: inline per-card, no confirmation dialog. Instant removal with toast feedback ("CV deleted").
  - **"Upload CV"** primary button in the page header opens `CvUploadSheet`.
- `src/components/cvs/CvUploadSheet.tsx` (reuse `Sheet`/`SheetContent` from `src/components/ui/sheet.tsx`): a right-side drawer with:
  - **Title** text `Input` (plain input, required).
  - **Format** `Select` dropdown with two options: `PDF` | `LaTeX`.
  - **Upload zone**: a drag-and-drop zone cloned from `FileUploadField` in `ApplicationSheet.tsx:121-253` (reuse the same validation, drop, and visual styles — extract a shared component only if duplication exceeds ~50 lines; otherwise inline-copied). Shows the selected file name on success.
  - **Conditional LaTeX preview**: when `format === 'latex'`, an additional section appears below the upload zone showing a read-only code panel (`.code-panel.expanded`) with the extracted LaTeX source. The source is read client-side via `await file.text()` and displayed in a `font-mono` pre/code block. Placeholder text shown when no file uploaded: `\documentclass{article}...`.
  - **Save** / **Cancel** buttons in the footer.
- **TopNav links**: update `TopNav.tsx` (`src/components/applications/TopNav.tsx`) to include two navigation links — **"Dashboard"** and **"CV Library"** — as sibling `button` elements (or `Link` components) with active-state highlighting via a `.nav-link.active` CSS class (`font-weight: 500`, `color: var(--fg)`). These sit to the right of the logo and left of the search bar. Keep the existing search bar and Sign out button intact.

### 3.1 Keyboard shortcuts — Escape key dismissal

All three right-side drawers/sheets MUST dismiss on the `Escape` key:

- **FormDrawer** (`ApplicationSheet.tsx`): add a `keydown` listener on `document` that calls `onClose` when `e.key === 'Escape'`. Remove listener on unmount.
- **CvUploadSheet**: same pattern — `useEffect` with `keydown` → `onClose`, cleanup on unmount.
- **CustomCvSheet**: same pattern.

Also retain existing click-outside-to-dismiss behavior (click on `.modal-overlay` backdrop when `e.target === e.currentTarget`).

### 4. CV picker for the *regular* application form (initial condition b)

Improve the existing `ApplicationSheet` so the CV file zone offers library CVs as a convenience alternative to uploading a fresh file:

- **Above** the CV upload zone, add a `Select` dropdown listing all library CVs. Each option is labeled `[LATEX] Title` or `[PDF] Title` — the format prefix in brackets makes the type visible at a glance. The first option is a placeholder: "Upload new file…". Select a library CV to pre-fill the CV slot; the upload zone then displays the selected CV's name as confirmation.
- When a library CV is chosen for the CV slot, store the selected `cv.id` (and fetched `file_path`) — but **do not** commit it to the application record's `cv_file_path` until submit; on submit, copy the library PDF into the app's folder (`{user_id}/{app_id}/cv.pdf`) so the existing per-application `getSignedApplicationFile` path (`src/lib/actions/applications.ts:111-129`) keeps working unchanged. Reuse `uploadApplicationFile(userId, appId, 'cv', fetchedFileBlob)` — fetch the library PDF via its signed URL, reconstruct the `File`, pass to the existing helper. New server action `copyCvToApplication(cvId, appId, kind)` is cleaner; **default: add `copyCvToApplication`** to `src/lib/actions/applications.ts` returning the new path, called after `createApplication` like the existing file path in `DashboardClient.tsx:108-124`.
- Keep the existing direct-upload path fully intact: library selection is additive, not a replacement. Choosing "Upload new file…" restores the default drop-zone behavior.
- Edge: a library CV deleted later must not break existing applications that copied from it — because each application stores its own copy, deletion is safe. The library `cvs` rows and application `applications` rows are independent after the copy.
- The cover letter slot is unchanged — no library picker there (cover letters remain upload-only per the user's spec).

### 5. Custom-CV entry point (step 0)

- Replace the "New Application" button in `DashboardClient.tsx` with a **split-button**: a primary "New Application" button on the left and a chevron toggle button on the right. The chevron (`▼`) opens a `DropdownMenu` (shadcn `src/components/ui/dropdown-menu.tsx`) positioned below the button (`.split-btn-menu`, absolute, `top: 100%`, `right: 0`).
  - The dropdown contains two items:
    1. **"New Application"** — icon + label "New Application", description "Add a job application manually". Calls the existing `openNew` handler.
    2. **"Custom CV (LaTeX)"** — icon + label "Custom CV (LaTeX)", description "ATS-optimized with AI suggestions". Calls `openWizard` (opens `CustomCvSheet`).
  - The "Custom CV (LaTeX)" item is **disabled** (`opacity: 0.4`, `cursor: not-allowed`) when `latexCvCount === 0`, with a tooltip "No LaTeX CVs in your library". The description text changes to "No LaTeX CVs in library" in the disabled state.
  - Close the dropdown on click outside (mousedown listener on `document`) and on item selection.
- Fetch the LaTeX-CV existence once per dashboard mount: add `latexCvCount: number` to `DashboardClientProps`; have `dashboard/page.tsx` call a new `getLatexCvCount()` (or reuse `listLatexCvs().length` — **default: count-only server action `getLatexCvCount()` returning a number** to keep the Dashboard page payload minimal) in parallel with the existing `Promise.all`.
- Clicking the custom item opens `CustomCvSheet` — **not** the existing `ApplicationSheet`.
- The custom option is the only path gated on LaTeX-CV presence per the user's spec (0 LaTeX CVs → disabled, unavailable).

### 6. Custom-CV suggestion wizard — the side panel (`CustomCvSheet`)

New `src/components/applications/CustomCvSheet.tsx`, a `Sheet side="right"` (max-width `720px` — wider than the 680px ApplicationSheet to accommodate code panels). Reuses the same header chrome as `ApplicationSheet` (`SheetHeader` sticky, `X` close, `text-lg font-semibold` title "Custom CV — ATS Match"). Internal `state` machine (`stage: 1..5`) drives the panel through stages; each stage swaps the body while keeping the same sheet open.

- **Wizard progress indicator**: a horizontal step bar (`.wizard-steps`) rendered at the top of the body, visible across all stages. Five labeled steps: "Offer Input", "Select CV", "Review", "Output", "Done". Each step is a thin bar segment with three states:
  - **Default**: muted text, `border-bottom: 2px solid var(--border)`.
  - **Active** (`.wizard-step.active`): dark text, `border-bottom-color: var(--accent)` — marks the current stage.
  - **Done** (`.wizard-step.done`): accent-colored text and border — marks completed stages (`i+1 < stage`).
  - Labels are `font-mono`, `font-size: 11px`, `text-transform: uppercase`, `letter-spacing: 0.03em`.

**Stages and exact behavior:**

- **S1 — Offer input.**
  - Two mutually-exclusive inputs (radio `Select` or toggle): "Job URL" (an `Input[type=url]`, reuses the `jobUrl` field styling from `ApplicationSheet.tsx:303-318`) and "Paste offer text" (a `textarea`, reuses the `notes` textarea styling from `ApplicationSheet.tsx:416-421`). At least one must be non-empty to advance.
  - "Continue →" button (shadcn primary `Button`). Disabled until an offer source is present.

- **S2 — CV select + suggest.**
  - A `Select` listing only LaTeX CVs (`listLatexCvs()`), showing `title`.
  - Selected CV's LaTeX source is fetched lazily (`getLatexSource(cvId)`) and held in state; it is **not** displayed here.
  - Primary button **"Suggest changes"** → calls new server action `suggestCvChanges(offerSource, offerKind, cvId)` (step 7). While pending: button shows a spinner (shadcn `Loader2` + `animate-spin`, disabled). On success → store suggestions, advance to S3. On error → toast "Could not generate suggestions" and stay in S2.
  - Back button returns to S1 without losing S1 input.

- **S3 — Suggested changes (step 3 + 4 of use case).**
  - Suggestions are the parsed response from the `suggestCvChanges` LLM call (see §7). Each suggestion carries `{ current, suggested, rationale? }` — the prototype may show hardcoded demo data for development, but the real implementation uses the LLM response exclusively.
  - Header row: a "Select all" / "Deselect all" toggle (a single checkbox that inverts all items' checked state) and a count label — "N suggestions found".
  - A scrollable list (`max-height: 420px`, `overflow-y: auto`) of suggestion items. Each item rendered in a bordered card (`.suggestion-item`):
    - Per-item header row: a `font-mono` label (e.g. "ATS Match · Experience") on the left, an individual `checkbox` on the right. Checkbox is **unchecked by default** (hard requirement).
    - **"Current text"** — a **read-only** code panel (`.code-panel`, `font-mono`, `bg-muted` background, `white-space: pre-wrap`, `max-height: 96px` with overflow hidden; expandable to `360px` via a "show more" toggle). Shows the original LaTeX fragment verbatim.
    - **"Suggested text"** — an **editable** `<textarea>` initialized to the suggested LaTeX fragment. Uses `font-mono`, `font-size: 13px`, `min-height: 80px`, `resize: vertical`, border styling matching `ApplicationSheet.tsx:417-419`. The textarea value is tracked per-suggestion in an `editedSuggestions` map keyed by suggestion `id`; editing a textarea stores the new value. If the user hasn't edited a suggestion, the initial `suggested` text is used.
    - The user's edit of the suggested text (from the textarea) is what gets applied during merge; the checkbox decides whether it's applied at all.
  - All items **unchecked by default** (hard requirement). The "Select all" toggle sets every item's checkbox to the same boolean state.
  - Footer (sticky bottom, inside `.drawer-footer`): **"Implement N changes"** primary button. Disabled when 0 accepted. Back button returns to S2 without losing selections.

- **S4 — Result (step 5).**
  - A single large `textarea` (read-only or editable — **default: editable** so the user can tidy the merged LaTeX) holding the full merged LaTeX document after applying accepted+edited changes.
  - Top of S4: a **"Copy to clipboard"** button (uses `navigator.clipboard.writeText`; toast "Copied" on success, "Copy failed" on error). This satisfies step 5's clipboard requirement and is the sole shipped export path.
  - The merged LaTeX is produced by a **client-side** apply step: for each accepted suggestion, locate the *Current* fragment in the original source (string `.replace` first match; if not found, skip with a toast per-item "1 change could not be located"). Because apply runs client-side, no extra round-trip is needed.
  - Edge: zero accepted changes → S4 still reachable (button label "Skip — view original"); merged text equals the original source.
  - Footer: **"Generate PDF"** button is present but **disabled**, with a tooltip "Deferred — copy to Overleaf to export PDF" (ties to the deferred PDF scope; see **PDF Generation**). And a **"Create application"** primary button → advances to S5.

- **S5 — Handoff to regular form (steps 6–7).**
  - The wizard advances to stage 5 ("Done") which shows a brief completion screen: a checkmark icon, heading "Application form opened", and instruction "Close this drawer to continue filling out your application."
  - On entering S5, the wizard immediately triggers the handoff programmatically:
    1. Position + company metadata comes from the `suggestCvChanges` response (combined LLM call — see §7). **No** separate `parseOfferMeta` round-trip.
    2. Close `CustomCvSheet` (`onClose()`).
    3. Open the regular `ApplicationSheet` (the existing component) in *create* mode with `formData` pre-filled: `{ company, position, url: jobUrl (only when offerKind === 'url'), status: 'Applied', date: today(), cv: selectedCv ? '[LATEX] Title' : '' }`. The `cv` field is pre-filled with the library CV reference so the form's CV dropdown shows it as selected; the user can change to "Upload new file…" if desired. All fields remain editable.
  - The generated LaTeX document lives in the user's clipboard (from S4). For the CV slot in the application form, the user can upload the compiled PDF via the upload zone or select a library CV — the regular form's CV picker (§4) handles both paths.
  - From here the existing `handleSave` in `DashboardClient.tsx:69-130` runs unchanged.

### 7. LLM integration for suggestions (step 3)

- New server action `suggestCvChanges` in a new file `src/lib/actions/cv-suggestions.ts` (`"use server"`). It:
  1. Resolves the offer text: if `offerKind === 'url'`, fetch the page HTML server-side with the global `fetch` and strip tags to visible text (no dependency on a scraping library — a minimal regex/text-extract; **do not** bake in a third-party readability package). Fallback on fetch failure: return `{ suggestions: [], meta: { positionTitle: "", company: "" } }` plus a distinct error code the UI surfaces as "Could not fetch job URL — paste the offer text instead." Keep substitutions of bad data out of the LLM payload.
  2. Calls the LLM via the OpenCode Zen OpenAI-compatible endpoint:
     - URL: `https://opencode.ai/zen/v1/chat/completions`
     - Model id: `big-pickle`
     - Auth: `Authorization: Bearer ${process.env.OPENCODE_API_KEY}` — **server-only env var** (never `NEXT_PUBLIC_`), mirroring how `SUPABASE_SERVICE_ROLE_KEY` is treated (`IMPLEMENTATION_CONTRACT.md` §3 rule). Add to `.env.local` and `.env.playwright` (E2E) blocks.
     - No new npm dependency: use the built-in `fetch` directly. Do **not** add `@ai-sdk/openai-compatible` or `@mastra/core` (the docs list the SDK package, but direct OpenAI-compatible HTTP is trivial and keeps the dependency footprint zero, matching the project's free-tier posture).
     - Request schema: a `messages` array with a system message defining the task and a user message containing the offer text + the LaTeX source. Request **JSON output** via a strict prompt and parse with `zod` (see below). Optionally set `response_format: { type: "json_object" }` if the model honors it; **default: request it**, fall back to extracting the first JSON object from the response text if the API returns 400 for that field.
  3. Returns `SuggestedChangesResponse`:
     ```ts
     export const suggestionSchema = z.object({
       current: z.string(),          // exact LaTeX fragment currently in the CV
       suggested: z.string(),        // proposed replacement LaTeX fragment
       rationale: z.string().optional(),
     });
     export const suggestionResponseSchema = z.object({
       suggestions: z.array(suggestionSchema).max(40),
       meta: z.object({
         positionTitle: z.string(),
         company: z.string(),
       }),
     });
     ```
  4. Mapping the LLM's output to a `Suggestion` UI type: `{ id: crypto.randomUUID()-client-side at render, current, suggested, accepted: false, editedSuggested: suggested }`. The `editedSuggested` is what's user-editable in S3. The apply step in S4 uses `accepted && editedSuggested`.

- Prompt the LLM to **only** suggest edits that improve keyword alignment with the offer **without fabricating experience**: system message must explicitly forbid inventing new jobs, employers, dates, or skills not present in the CV, and must constrain `current` to be a *verbatim* substring of the provided LaTeX so the client-side `.replace` can locate it. Document this invariant in the prompt text and in the plan.

#### Mocking & safety (user's explicit requirement)

- Provide a **mock provider** behind the same `suggestCvChanges` signature, selected by an env flag: `CV_SUGGESTION_MODE = "mock"` (default for tests/dev) vs `"live"` (explicit opt-in). Implementer adds `src/lib/actions/cv-suggestions.mock.ts` exporting `mockSuggestCvChanges(...)` returning a canned `Suggestion[]` array (3 realistic old→new LaTeX fragments from a small fixtures file). The real `suggestCvChanges` checks `process.env.CV_SUGGESTION_MODE`; `"mock"` short-circuits before touching network/key.
- Tests (Vitest, mirroring `tests/metrics.test.ts`'s zero-dependency style) cover: the apply-merge function (old→new `.replace`), the "current not found" skip path, the select-all/deselect-all toggle state reducer, and the mock provider's shape. E2E (Playwright, mirrors `tests/e2e/app.spec.ts`) drives the wizard end-to-end in `mock` mode: upload a LaTeX CV → open custom entry → paste a fake offer → suggest (mock) → accept 2 → implement → assert merged LaTeX contains the new fragments → create application → assert the regular form prefilled company/position.
- No E2E ever calls the live OpenCode endpoint. The paid/free API path is exercised only by the single user manually.

### 8. PDF generation & step 5.i (deferred — feasibility report)

**Conclusion: not viable on the current free-tier stack for now; ship copy-to-clipboard.** This is the "feasibility report" the user asked for.

Constraints discovered:
- A LaTeX document compiles to PDF only through a full TeX distribution (TeX Live is ~5GB installed; MiKTeX similar) running `pdflatex`/`xelatex`/`lualatex`. There is no pure-JS LaTeX compiler that handles a generic real-world `.tex` (packages, fonts, TikZ, biber) reliably.
- The project deploys on Vercel free tier and runs server actions in serverless functions with a 250MB-image and short-duration ceiling; bundling TeX Live is infeasible. Putting the toolchain in a separate long-lived process on another free-tier host (Fly.io/Render) is operationally heavier than the personal-use case justifies right now.
- A hosted LaTeX-rendering SaaS (DynamicDocs, latexonline.net, a Gotenberg + LibreOffice container which can't compile LaTeX anyway) introduces a third-party account/key/money dependency the user explicitly wanted to avoid, and LaTeX-specific SaaS offerings are thin and rate-limited.

Chosen deferral:
- The wizard ships a functional **"Copy to clipboard"** button (step 5) as the export path. The "Generate PDF" button is rendered but disabled with tooltip "Deferred — copy to Overleaf to export PDF."
- Document the canonical manual path in the UI: a small muted line under the clipboard button — "Paste into Overleaf (or your LaTeX editor) and compile to PDF."

Reactivation criteria (future, **not** this plan): only revisit in-platform PDF gen if either (a) the user adds a self-hosted TeX worker (separate Fly.io container the app calls over HTTPS) — smallest viable design is a single `/compile` POST endpoint returning a PDF blob, behind a secret; or (b) a free, reliable LaTeX-SaaS appears that fits the single-user posture. The data shape for either: server action `compileLatexToPdf(latexSource): Promise<{ url: string }>` storing the result in `job-documents`/`cvs` storage and returning a signed URL, reused for inline preview via the existing `<iframe>`/`<a download>` pattern (`ARCHITECTURAL_DESIGN.md` §8). This is recorded so a later plan does not re-research the constraints.


### 9. Responsive design

Two breakpoints ensure the UI degrades gracefully on smaller viewports. Apply these rules in the global CSS (Tailwind responsive utilities or custom media queries) and test both breakpoints during implementation.

**Breakpoint 1: ≤920px** (tablet / small desktop)
- `.stats-grid` collapses from 4 columns to 2 (`grid-template-columns: repeat(2, 1fr)`).
- `.form-grid` collapses from 2 columns to 1 (`grid-template-columns: 1fr`).
- Drawers (`.drawer`) switch from `max-width: 680px` (or `720px` for wizard) to `max-width: 100%`.
- `.stat-card .stat-num` reduces from `font-size: 32px` to `26px`.
- TopNav search input shrinks to `width: 120px`.
- TopNav nav group gap reduces to `8px`.

**Breakpoint 2: ≤640px** (mobile)
- `.stats-grid` collapses to 1 column.
- `.cv-grid` collapses to 1 column (`grid-template-columns: 1fr`).
- `.container` padding reduces to `16px` inline.
- TopNav inner wraps (`flex-wrap: wrap`) with `gap: 8px`.
- `.ds-table` font size shrinks to `13px`; cell padding reduces to `8px 10px`. The table container must scroll horizontally (`overflow: auto`) on the parent wrapper to prevent overflow.
- Auth card padding reduces to `24px`.

The CV Library page, wizard stages, and drawer layouts all inherit these breakpoint behaviors — no component-specific overrides needed beyond the patterns above.

---

## Critical files & anchors

- `src/components/applications/ApplicationSheet.tsx` — the existing right-side drawer to be reused as the *final* handoff target (S5); copy its `Sheet`/`SheetHeader`/`field` patterns for `CustomCvSheet`, and its `FileUploadField` (line 121) for CV upload zones.
- `src/components/applications/DashboardClient.tsx:182` — the "New Application" button to be replaced by the split-button dropdown; `handleSave` (line 69) and the server-action imports (lines 19-36) define the contract `CustomCvSheet`'s completion must feed into.
- `src/lib/actions/applications.ts` + `src/lib/validation.ts` — server-action + zod conventions to mirror for the new `cvs` table; the `"use server"` + `getUser()` + `revalidatePath` guard pattern is the template.
- `src/lib/storage.ts` / `src/lib/storage-client.ts` — the admin/server vs browser storage split to replicate for `cvs` (`removeCvFiles`, `uploadCvFile`); bucket is the existing private `job-documents`.
- `.env.local` — add `OPENCODE_API_KEY` (server-only) and `CV_SUGGESTION_MODE` (`"mock"` default) in the same literal-block style as `IMPLEMENTATION_CONTRACT.md` §2.

---

## Verification

Because this plan's deliverable is a document (Approach §0), verification is structural, not runtime:

1. **Post-placement check** — after `.context/custom_latex_plan.md` is written, run `grep -c "^## " .context/custom_latex_plan.md`; expect ≥3 top sections, and confirm the file opens as valid markdown (head renders the title).
2. **Later-implementation smoke (recorded for the implementer, not now):** with `CV_SUGGESTION_MODE=mock`, `npm run dev`, sign in, upload a `.tex` file via the new CV library, see the custom entry enabled, paste a fake offer, see a mocked suggestion list, check 2 → Implement → assert the merged textarea contains both new fragments → Create application → assert the regular form opens with position/company prefilled. This path exercises every NEW behavior end-to-end without calling the live LLM.
3. **Existing suite must still pass** after the future implementation: `npm test` (4 metrics tests) and `npx playwright test` (login→create→delete) unchanged in behavior.

---

## Assumptions & contingencies

- **Assumption:** OpenCode Zen "Big Pickle" remains free for the single user during implementation. The Zen pricing page confirm it is free "for a limited time" with a privacy caveat that submitted data "may be used to improve the model" during the free period. **Contingency:** if it goes paid or the privacy posture becomes unacceptable, set `CV_SUGGESTION_MODE="mock"` permanently and surface "suggestions unavailable" in the UI; the live path is cleanly separable behind that one env flag, so no rewrite is needed.
- **Assumption — storage folder shape:** `{user_id}/cvs/{cv_id}.{ext}` keeps the first segment = user id so existing bucket RLS policies still apply. **If `storage.foldername` semantics differ**, add the `cvs`-segment policy triplet described in Approach 1.2 fallback (b). The implementer verifies with a single `list` test before writing upload code.
- **Assumption — proxy coverage:** `/dashboard/cvs` is protected by the existing `proxy.ts` matcher; re-read `proxy.ts:40` before relying on it.
- **Deferred features are not shipped as broken:** the disabled "Generate PDF" button is deliberately inert; the only shipped export path is clipboard → Overleaf. No stub compile endpoint is added.
