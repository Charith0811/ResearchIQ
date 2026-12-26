import { NextRequest, NextResponse } from "next/server";
import { createClient, isSupabaseSsrConfigured } from "@/lib/supabase/server";
import type { ResearchDepth } from "@/types/research";

const VALID_DEPTHS = new Set<ResearchDepth>(["quick", "standard", "deep"]);

export async function GET() {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, default_depth, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Unable to load profile." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    profile: profile ?? {
      id: user.id,
      email: user.email ?? "",
      full_name: (user.user_metadata?.full_name as string | undefined) ?? "",
      default_depth: "standard",
    },
  });
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { full_name?: unknown; default_depth?: unknown };
  try {
    body = (await request.json()) as { full_name?: unknown; default_depth?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const fullName =
    typeof body.full_name === "string" ? body.full_name.trim().slice(0, 120) : "";
  const defaultDepth: ResearchDepth =
    typeof body.default_depth === "string" &&
    VALID_DEPTHS.has(body.default_depth as ResearchDepth)
      ? (body.default_depth as ResearchDepth)
      : "standard";

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        email: user.email ?? "",
        full_name: fullName,
        default_depth: defaultDepth,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("id, email, full_name, default_depth, updated_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: data });
}
