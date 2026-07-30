"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import {
  suggestionResponseSchema,
  type SuggestionResponse,
} from "@/lib/validation";

// ─── Mock provider ──────────────────────────────────────────────

const MOCK_SUGGESTIONS: SuggestionResponse = {
  suggestions: [
    {
      current: "\\section{Experience}\n\\textbf{Software Engineer} & ABC Corp",
      suggested:
        "\\section{Experience}\n\\textbf{Senior Software Engineer} & ABC Corp",
      rationale:
        "Align title with the senior-level keyword from the job description.",
    },
    {
      current: "\\item Proficient in React and Node.js",
      suggested:
        "\\item Proficient in React, Node.js, and TypeScript",
      rationale:
        "Added TypeScript — mentioned as a required skill in the offer.",
    },
    {
      current: "\\item Built REST APIs",
      suggested:
        "\\item Built and deployed RESTful APIs using Express and PostgreSQL",
      rationale:
        "Expanded to match the job's explicit mention of Express and PostgreSQL.",
    },
  ],
  meta: {
    positionTitle: "Senior Frontend Engineer",
    company: "Acme Corp",
  },
};

async function mockSuggestCvChanges(
  _offerText: string,
  _offerKind: "url" | "text",
  _latexSource: string,
): Promise<SuggestionResponse> {
  // Simulate network latency
  await new Promise((r) => setTimeout(r, 800));
  return MOCK_SUGGESTIONS;
}

// ─── Live provider ───────────────────────────────────────────────

const OPENCODE_URL = "https://opencode.ai/zen/v1/chat/completions";
const OPENCODE_MODEL = "big-pickle";

const SYSTEM_PROMPT = `You are an expert LaTeX CV editor. Your task is to suggest targeted edits
to a LaTeX CV to improve alignment with a job offer — specifically for ATS keyword matching.

RULES (MUST follow):
1. ONLY suggest edits that improve keyword/terminology alignment with the offer.
2. NEVER fabricate experience: do NOT invent new jobs, employers, dates, degrees,
   certifications, or skills not already present in the CV. You may rephrase or
   reorder existing text to surface relevant keywords, but you cannot add new facts.
3. For every suggestion, the "current" field MUST be a verbatim, exact substring of
   the provided LaTeX source. The client will use a literal string-replace to apply
   edits. If the substring does not exist verbatim in the source, it will fail.
   Copy it exactly, including whitespace and formatting.
4. Output ONLY valid JSON matching this schema — no commentary, no markdown fences:
{
  "suggestions": [
    {
      "current": "exact LaTeX fragment from the CV",
      "suggested": "replacement LaTeX fragment",
      "rationale": "brief explanation of why this improves ATS match"
    }
  ],
  "meta": {
    "positionTitle": "extracted job title from the offer",
    "company": "extracted company name from the offer"
  }
}
5. Limit to at most 6 suggestions — only the most impactful keyword gaps.
6. If the offer text is ambiguous or you cannot extract position/company,
   set those fields to empty strings.
7. Rationale must be a single sentence explaining the keyword alignment benefit.`;

function buildUserPrompt(
  offerText: string,
  latexSource: string,
): string {
  return `JOB OFFER TEXT:
${offerText}

LATEX CV SOURCE:
${latexSource}`;
}

async function liveSuggestCvChanges(
  offerText: string,
  _offerKind: "url" | "text",
  latexSource: string,
): Promise<SuggestionResponse> {
  const apiKey = process.env.OPENCODE_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENCODE_API_KEY environment variable is not set. Set it in .env.local or switch CV_SUGGESTION_MODE to 'mock'.",
    );
  }

  const body: Record<string, unknown> = {
    model: OPENCODE_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: buildUserPrompt(offerText, latexSource),
      },
    ],
    temperature: 0.3,
    // Reasoning models need generous headroom: CoT + final JSON output
    max_tokens: 16384,
  };
  // Try with response_format; some providers reject it
  const response = await fetch(OPENCODE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error("[cv-suggestions] API error response:", text.slice(0, 500));
    throw new Error(`OpenCode API error ${response.status}: ${text.slice(0, 200)}`);
  }

  const json = await response.json();

  // Debug: log the raw response structure (first time only, truncated)
  console.error(
    "[cv-suggestions] Raw response keys:",
    Object.keys(json),
    "choices:",
    JSON.stringify(json.choices).slice(0, 300),
  );
  // Try multiple paths to extract content
  let content: string | null = null;
  const msg = json.choices?.[0]?.message;
  if (msg?.content) {
    content = msg.content;
  } else if (json.choices?.[0]?.text) {
    content = json.choices[0].text;
  } else if (typeof msg === "string") {
    content = msg;
  } else if (msg?.reasoning_content && !msg.content) {
    // Reasoning model (e.g. DeepSeek) that exhausted tokens before
    // writing final answer — try to extract JSON from the end of reasoning
    console.error("[cv-suggestions] content empty, falling back to reasoning_content tail");
    const tail = msg.reasoning_content.slice(-8000);
    const match = tail.match(/\{[\s\S]*\}/);
    if (match) content = match[0];
  }

  if (!content) {
    console.error("[cv-suggestions] Full response:", JSON.stringify(json).slice(0, 1500));
    throw new Error("Empty response from LLM — model may have run out of tokens. Try a shorter CV or increase max_tokens.");
  }

  // Try parsing the content as JSON; if it fails, try extracting JSON block
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    // Attempt to extract the first JSON object from the text
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Could not parse LLM response as JSON");
    parsed = JSON.parse(match[0]);
  }

  return suggestionResponseSchema.parse(parsed);
 }

// ─── Resolve offer text ─────────────────────────────────────────

async function resolveOfferText(
  offerSource: string,
  offerKind: "url" | "text",
): Promise<string> {
  if (offerKind === "text") return offerSource;

  // Fetch the URL and strip HTML tags to plain text
  try {
    const response = await fetch(offerSource, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; JobTracker/1.0; +https://tracker.local)",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    // Remove script and style content
    const noScripts = html.replace(
      /<script[^>]*>[\s\S]*?<\/script>/gi,
      "",
    );
    const noStyles = noScripts.replace(
      /<style[^>]*>[\s\S]*?<\/style>/gi,
      "",
    );
    // Strip all remaining tags
    const text = noStyles.replace(/<[^>]+>/g, " ");
    // Collapse whitespace
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) throw new Error("Empty content");
    return cleaned;
  } catch (err) {
    throw new Error(
      `Could not fetch job URL: ${err instanceof Error ? err.message : "Unknown error"}. Paste the offer text instead.`,
    );
  }
}

// ─── Public server action ───────────────────────────────────────

export type OfferKind = "url" | "text";

export interface SuggestResult {
  suggestions: SuggestionResponse["suggestions"];
  meta: SuggestionResponse["meta"];
  /** True when the mock provider was used */
  mock: boolean;
}

export async function suggestCvChanges(
  offerSource: string,
  offerKind: OfferKind,
  cvId: string,
): Promise<SuggestResult> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch the CV's LaTeX source
  const { data: cv, error: cvError } = await supabase
    .from("cvs")
    .select("source, format")
    .eq("id", cvId)
    .eq("user_id", user.id)
    .single();

  if (cvError || !cv) throw new Error("CV not found");
  if (cv.format !== "latex") throw new Error("Not a LaTeX CV");
  if (!cv.source) throw new Error("No LaTeX source available");

  // Resolve offer text
  const offerText = await resolveOfferText(offerSource, offerKind);

  const mode = process.env.CV_SUGGESTION_MODE ?? "mock";

  let result: SuggestionResponse;
  if (mode === "mock") {
    result = await mockSuggestCvChanges(offerText, offerKind, cv.source);
  } else {
    result = await liveSuggestCvChanges(offerText, offerKind, cv.source);
  }

  return {
    suggestions: result.suggestions,
    meta: result.meta,
    mock: mode === "mock",
  };
}
