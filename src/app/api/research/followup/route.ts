import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { extractDomain } from "@/lib/utils";
import { callYouResearchApi, YouApiError } from "@/lib/you-research";
import type { FollowUpMode, ResearchSource } from "@/types/research";

const VALID_MODES = new Set<FollowUpMode>(["clarify", "compare", "deepen"]);

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

function buildModeInstruction(mode: FollowUpMode): string {
  switch (mode) {
    case "clarify":
      return "Provide a clear, source-backed clarification of the specific concept or claim.";
    case "compare":
      return "Compare perspectives, trade-offs, or metrics across multiple retrieved sources.";
    case "deepen":
    default:
      return "Conduct a deeper technical and evidence-focused analysis with specific citations.";
  }
}

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(`followup:${getClientIp(request)}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before asking another follow-up." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: {
    originalQuery?: unknown;
    question?: unknown;
    mode?: unknown;
    sessionSummary?: unknown;
    recentMessages?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (typeof body.originalQuery !== "string" || body.originalQuery.trim().length < 3) {
    return NextResponse.json({ error: "Original research query is required." }, { status: 400 });
  }

  if (typeof body.question !== "string" || body.question.trim().length < 3) {
    return NextResponse.json(
      { error: "Follow-up question must be at least 3 characters." },
      { status: 400 }
    );
  }

  if (body.question.trim().length > 2000) {
    return NextResponse.json(
      { error: "Follow-up question must be at most 2000 characters." },
      { status: 400 }
    );
  }

  const mode: FollowUpMode =
    typeof body.mode === "string" && VALID_MODES.has(body.mode as FollowUpMode)
      ? (body.mode as FollowUpMode)
      : "deepen";

  const summaryContext =
    typeof body.sessionSummary === "string" && body.sessionSummary.trim()
      ? `\nCurrent session context: ${body.sessionSummary.trim().slice(0, 800)}`
      : "";

  const historyLines = Array.isArray(body.recentMessages)
    ? body.recentMessages
        .slice(-4)
        .map((m: { role?: string; content?: string }) =>
          `${m.role === "user" ? "User" : "Assistant"}: ${(m.content || "").slice(0, 250)}`
        )
        .join("\n")
    : "";

  const conversationBlock = historyLines
    ? `\nRecent follow-up conversation:\n${historyLines}`
    : "";

  const researchPrompt = [
    `Original research topic: "${body.originalQuery.trim()}"`,
    summaryContext,
    conversationBlock,
    `\nFollow-up question (${mode}): "${body.question.trim()}"`,
    buildModeInstruction(mode),
    "Cite retrieved web sources accurately. Do not fabricate citations or statistics.",
  ]
    .filter(Boolean)
    .join("\n");

  const effort = mode === "deepen" ? "standard" : "quick";

  try {
    const apiResult = await callYouResearchApi(researchPrompt, effort);
    const content = apiResult.output?.content?.trim() ?? "";
    const rawSources = Array.isArray(apiResult.output?.sources)
      ? apiResult.output.sources
      : [];

    if (!content) {
      return NextResponse.json(
        { error: "You.com Research API returned an empty follow-up response." },
        { status: 502 }
      );
    }

    const newSources: ResearchSource[] = rawSources
      .filter((s) => typeof s.url === "string" && s.url.trim().length > 0)
      .map((s, idx) => {
        const url = s.url.trim();
        const domain = extractDomain(url);
        return {
          id: `fu-src-${Date.now()}-${idx + 1}`,
          position: idx + 1,
          title: s.title?.trim() || domain,
          domain,
          url,
          excerpt:
            Array.isArray(s.snippets) && s.snippets.length > 0
              ? s.snippets.filter(Boolean).join(" ").trim()
              : undefined,
        };
      });

    return NextResponse.json({
      content,
      evidenceOrigin: "newly_retrieved",
      newSources,
    });
  } catch (err) {
    if (err instanceof YouApiError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unexpected error while processing follow-up research." },
      { status: 500 }
    );
  }
}
