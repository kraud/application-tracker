import { NextResponse } from "next/server";

export async function GET() {
  // Phase 2: exchange code for session → redirect /dashboard
  return NextResponse.redirect(new URL("/dashboard", process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"));
}
