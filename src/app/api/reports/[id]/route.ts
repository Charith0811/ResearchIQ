import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient, isSupabaseSsrConfigured } from "@/lib/supabase/server";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({ updated: false });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  let body: {
    isSaved?: boolean;
    isFavorite?: boolean;
    title?: string;
    createShareLink?: boolean;
  };
  try {
    body = (await request.json()) as {
      isSaved?: boolean;
      isFavorite?: boolean;
      title?: string;
      createShareLink?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.isSaved === "boolean") {
    updates.is_saved = body.isSaved;
  }
  if (typeof body.isFavorite === "boolean") {
    updates.is_favorite = body.isFavorite;
  }
  if (typeof body.title === "string" && body.title.trim().length > 0) {
    updates.title = body.title.trim().slice(0, 240);
  }

  let shareToken: string | undefined;
  if (body.createShareLink) {
    shareToken = crypto.randomUUID();
    updates.is_public = true;
    updates.share_token = shareToken;
  }

  if (Object.keys(updates).length > 0) {
    await supabase
      .from("research_reports")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id);
  }

  return NextResponse.json({
    updated: true,
    shareToken,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({ deleted: false });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const { data: rep } = await supabase
    .from("research_reports")
    .select("session_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (rep?.session_id) {
    await supabase
      .from("research_sessions")
      .delete()
      .eq("id", rep.session_id)
      .eq("user_id", user.id);
  } else {
    await supabase
      .from("research_reports")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
  }

  return NextResponse.json({ deleted: true });
}
