import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { callYouResearchApi, YouApiError } from "@/lib/you-research";
import type { ReportSectionKey, ResearchDepth } from "@/types/research";

const ALLOWED_SECTIONS = new Set<ReportSectionKey>([
  "executive_summary",
  "introduction",
  "research_methodology",
  "key_findings",
  "detailed_analysis",
  "source_comparison",
  "conflicting_evidence",
  "limitations",
  "conclusion",
]);

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(`section:${getClientIp(request)}`, 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before regenerating a section." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: { query?: unknown; sectionKey?: unknown; sectionTitle?: unknown; depth?: unknown };
  try {
    body = (await request.json()) as {
      query?: unknown;
      sectionKey?: unknown;
      sectionTitle?: unknown;
      depth?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (typeof body.query !== "string" || body.query.trim().length < 5) {
    return NextResponse.json({ error: "Valid research query is required." }, { status: 400 });
  }

  if (
    typeof body.sectionKey !== "string" ||
    !ALLOWED_SECTIONS.has(body.sectionKey as ReportSectionKey)
  ) {
    return NextResponse.json({ error: "Invalid section key." }, { status: 400 });
  }

  const sectionTitle =
    typeof body.sectionTitle === "string" && body.sectionTitle.trim()
      ? body.sectionTitle.trim()
      : body.sectionKey;

  const depth: ResearchDepth =
    body.depth === "deep" || body.depth === "standard" || body.depth === "quick"
      ? body.depth
      : "quick";

  const focusedPrompt = `For the research question: "${body.query.trim()}", provide a concise, evidence-backed "${sectionTitle}" section using cited web sources. Only state facts supported by retrieved sources.`;

  try {
    const apiResult = await callYouResearchApi(focusedPrompt, depth);
    const content = apiResult.output?.content?.trim() ?? "";
    const sources = Array.isArray(apiResult.output?.sources)
      ? apiResult.output.sources
      : [];

    if (!content) {
      return NextResponse.json(
        { error: "You.com Research API returned an empty response for this section." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      sectionKey: body.sectionKey,
      content,
      sources,
    });
  } catch (err) {
    if (err instanceof YouApiError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to regenerate section." },
      { status: 500 }
    );
  }
}
