import { NextRequest, NextResponse } from "next/server";
import {
  createClient,
  createSupabaseAdmin,
  isSupabaseConfigured,
  isSupabaseSsrConfigured,
} from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  if (!isSupabaseSsrConfigured() && !isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured for shared links." },
      { status: 503 }
    );
  }

  const { token } = await context.params;
  const supabase = isSupabaseSsrConfigured()
    ? await createClient()
    : createSupabaseAdmin();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("research_reports")
    .select(
      `
      id,
      title,
      sections,
      follow_up_questions,
      created_at,
      research_sessions ( depth ),
      research_sources ( id, position, title, domain, url, excerpt )
    `
    )
    .eq("share_token", token)
    .eq("is_public", true)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Shared report not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ report: data });
}
