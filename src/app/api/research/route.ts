import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSupabaseSsrConfigured } from "@/lib/supabase/server";
import { callYouResearchApi, YouApiError } from "@/lib/you-research";
import type { ResearchDepth } from "@/types/research";

const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const MIN_QUERY_LENGTH = 5;
const MAX_QUERY_LENGTH = 4000;
const VALID_DEPTHS = new Set<ResearchDepth>(["quick", "standard", "deep"]);

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export async function GET() {
  const configured = Boolean(process.env.YDC_API_KEY?.trim());
  const supabaseConfigured = isSupabaseSsrConfigured();
  return NextResponse.json({
    configured,
    supabaseConfigured,
    provider: "you.com",
  });
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit(clientIp, 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please wait before submitting another research request.",
        code: "RATE_LIMIT_EXCEEDED",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: "Request payload exceeds the maximum allowed size (16 KB).",
        code: "PAYLOAD_TOO_LARGE",
      },
      { status: 413 }
    );
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body.", code: "INVALID_BODY" },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: "Request payload exceeds the maximum allowed size (16 KB).",
        code: "PAYLOAD_TOO_LARGE",
      },
      { status: 413 }
    );
  }

  let body: { query?: unknown; depth?: unknown };
  try {
    body = JSON.parse(rawText) as { query?: unknown; depth?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  if (typeof body.query !== "string") {
    return NextResponse.json(
      { error: "A research query string is required.", code: "INVALID_QUERY" },
      { status: 400 }
    );
  }

  const query = body.query.trim();
  if (query.length < MIN_QUERY_LENGTH) {
    return NextResponse.json(
      {
        error: `Research query must be at least ${MIN_QUERY_LENGTH} characters.`,
        code: "QUERY_TOO_SHORT",
      },
      { status: 400 }
    );
  }

  if (query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      {
        error: `Research query must be at most ${MAX_QUERY_LENGTH} characters.`,
        code: "QUERY_TOO_LONG",
      },
      { status: 400 }
    );
  }

  let depth: ResearchDepth = "standard";
  if (body.depth !== undefined) {
    if (typeof body.depth !== "string" || !VALID_DEPTHS.has(body.depth as ResearchDepth)) {
      return NextResponse.json(
        {
          error: "Invalid research depth. Must be one of: quick, standard, deep.",
          code: "INVALID_DEPTH",
        },
        { status: 400 }
      );
    }
    depth = body.depth as ResearchDepth;
  }

  try {
    const apiResult = await callYouResearchApi(query, depth);
    const content = apiResult.output?.content ?? "";
    const contentType = apiResult.output?.content_type ?? "text/markdown";
    const sources = Array.isArray(apiResult.output?.sources)
      ? apiResult.output.sources
      : [];

    return NextResponse.json({
      query,
      depth,
      output: {
        content,
        content_type: contentType,
        sources,
      },
    });
  } catch (err) {
    if (err instanceof YouApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }

    return NextResponse.json(
      {
        error: "An unexpected server error occurred while processing research.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
