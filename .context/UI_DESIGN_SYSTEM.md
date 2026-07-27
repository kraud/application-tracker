<!-- PRIMARY DESIGN SOURCE: prototype/job-tracker-dashboard.html -->
<!-- This document supplements the prototype; the prototype is the authoritative visual reference. -->
<!-- When the prototype and this doc conflict, the prototype wins. -->
# UI & Design System Specification

## 1. Visual Language & Style
- **Aesthetic:** Sober, professional, minimal, clean corporate developer aesthetic.
- **Color Palette (Tailwind tokens):**
  - Background: Neutral Slate (`slate-50` light / `slate-950` dark)
  - Primary Accent: Slate (`slate-900` / `slate-100`)
  - Status Badges:
    - *Wishlist:* `bg-slate-100 text-slate-800`
    - *Applied:* `bg-blue-100 text-blue-800`
    - *Interviewing:* `bg-amber-100 text-amber-800`
    - *Offer:* `bg-emerald-100 text-emerald-800`
    - *Rejected:* `bg-rose-100 text-rose-800`
- **Typography:** Inter or standard system sans-serif.

---

## 2. Page & Layout Breakdown

### A. Authentication Page (`/login`)
- Simple centered card with tabs for "Sign In" and "Sign Up".
- Email/Password form fields + Google OAuth button.

### B. Main Dashboard Layout (`/dashboard`)
- **Canonical app root.** Unauthenticated users are redirected here from `/` so `/dashboard` is the link target after login.
- **Top Navigation Bar:** App title, search bar, "New Application" primary button, User Profile dropdown.
- **Metrics Overview Bar (4 Stat Cards):**
  - Total Applications
  - Active Interviews
  - Offers Received
  - Actions Due (Follow-ups)
- **Main Data Section:**
  - **Filter Controls:** Search text input, Status dropdown filter, Sort control.
  - **Data Table:** Columns for Company, Position, Date Applied, Status, Files, Actions (`Edit`, `Delete`).
  - **Empty State:** Clean illustration/text prompting user to add their first application.

### C. Application Form Modal / Drawer (`Add / Edit`)
- Form fields arranged in a 2-column layout:
  - *Left Column:* Company, Position, Job URL, Status, Applied Date, Follow-up Date.
  - *Right Column:* Contact Person, Notes (Markdown or multiline text), PDF Upload slots (CV & Cover Letter).

---

## 3. AI Generation Prompt Template
*(Copy and paste this into AI UI generators like v0.dev or Cursor to build the layout)*

> "Create a Next.js 14 App Router dashboard page for a Job Application Tracker using Tailwind CSS and Lucide icons. Include a header with a search bar and '+ New Application' button. Include a 4-card metric summary at the top (Total, Interviewing, Offers, Follow-ups needed). Below that, render a sleek data table showing Company Name, Job Title, Applied Date, Status Badge (use distinct light colors for Applied, Interviewing, Offer, Rejected), linked Custom CV PDF icon button, and an actions dropdown menu. Style it with a clean, modern, neutral Slate background."
