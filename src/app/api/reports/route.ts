import { NextRequest, NextResponse } from "next/server";
import { createClient, isSupabaseSsrConfigured } from "@/lib/supabase/server";
import type {
  FollowUpMessage,
  ReportSection,
  ResearchHistoryItem,
  ResearchIntelligence,
  ResearchReport,
  ResearchSource,
} from "@/types/research";

export async function GET() {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({
      configured: false,
      reports: [],
      history: [],
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: sessions, error } = await supabase
    .from("research_sessions")
    .select(
      `
      id,
      query,
      depth,
      status,
      created_at,
      research_reports (
        id,
        title,
        sections,
        follow_up_questions,
        raw_markdown,
        intelligence,
        is_saved,
        is_favorite,
        is_public,
        share_token,
        created_at,
        research_sources (
          id,
          position,
          title,
          domain,
          url,
          excerpt
        ),
        research_conversations (
          id,
          role,
          mode,
          content,
          evidence_origin,
          new_sources,
          created_at
        )
      )
    `
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({
      configured: true,
      reports: [],
      history: [],
    });
  }

  const reports: ResearchReport[] = [];
  const history: ResearchHistoryItem[] = [];

  for (const s of sessions ?? []) {
    const rep = Array.isArray(s.research_reports)
      ? s.research_reports[0]
      : s.research_reports;
    if (!rep) continue;

    const sources: ResearchSource[] = (rep.research_sources ?? [])
      .map(
        (src: {
          id: string;
          position: number;
          title: string;
          domain: string;
          url: string;
          excerpt?: string;
        }) => ({
          id: src.id,
          position: src.position,
          title: src.title,
          domain: src.domain,
          url: src.url,
          excerpt: src.excerpt ?? undefined,
        })
      )
      .sort((a: ResearchSource, b: ResearchSource) => a.position - b.position);

    const followUpThread: FollowUpMessage[] = (
      rep.research_conversations ?? []
    ).map(
      (msg: {
        id: string;
        role: "user" | "assistant";
        mode?: "clarify" | "compare" | "deepen";
        content: string;
        evidence_origin?: "newly_retrieved" | "session_context";
        new_sources?: ResearchSource[];
        created_at: string;
      }) => ({
        id: msg.id,
        role: msg.role,
        mode: msg.mode ?? undefined,
        content: msg.content,
        evidenceOrigin: msg.evidence_origin ?? undefined,
        newSources: msg.new_sources ?? [],
        createdAt: msg.created_at,
      })
    );

    reports.push({
      id: rep.id,
      title: rep.title || s.query,
      query: s.query,
      depth: s.depth,
      createdAt: s.created_at,
      isSampleData: false,
      sections: (rep.sections ?? []) as ReportSection[],
      sources,
      followUpQuestions: (rep.follow_up_questions ?? []) as string[],
      rawMarkdown: rep.raw_markdown ?? undefined,
      intelligence: (rep.intelligence ?? undefined) as
        | ResearchIntelligence
        | undefined,
      followUpThread,
    });

    history.push({
      id: rep.id,
      title: rep.title || s.query,
      query: s.query,
      depth: s.depth,
      createdAt: s.created_at,
      sourceCount: sources.length,
      status: s.status,
      isSaved: Boolean(rep.is_saved),
      isFavorite: Boolean(rep.is_favorite),
      isSampleData: false,
    });
  }

  return NextResponse.json({
    configured: true,
    reports,
    history,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseSsrConfigured()) {
    return NextResponse.json({ persisted: false });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { report?: ResearchReport };
  try {
    body = (await request.json()) as { report?: ResearchReport };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const report = body.report;
  if (!report || !report.query) {
    return NextResponse.json({ error: "Report payload is required." }, { status: 400 });
  }

  const { data: sessionData, error: sessionError } = await supabase
    .from("research_sessions")
    .insert({
      user_id: user.id,
      query: report.query,
      depth: report.depth,
      status: "completed",
    })
    .select("id")
    .single();

  if (sessionError || !sessionData) {
    return NextResponse.json({ persisted: false });
  }

  const { data: reportData, error: reportError } = await supabase
    .from("research_reports")
    .insert({
      session_id: sessionData.id,
      user_id: user.id,
      title: report.query,
      sections: report.sections,
      follow_up_questions: report.followUpQuestions,
      raw_markdown: report.rawMarkdown ?? null,
      intelligence: report.intelligence ?? null,
    })
    .select("id")
    .single();

  if (reportError || !reportData) {
    return NextResponse.json({ persisted: false });
  }

  if (report.sources.length > 0) {
    const rows = report.sources.map((src) => ({
      report_id: reportData.id,
      user_id: user.id,
      position: src.position,
      title: src.title,
      domain: src.domain,
      url: src.url,
      excerpt: src.excerpt ?? null,
    }));

    await supabase.from("research_sources").insert(rows);
  }

  return NextResponse.json({
    persisted: true,
    id: reportData.id,
  });
}
