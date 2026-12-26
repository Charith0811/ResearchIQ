import type { ResearchDepth } from "@/types/research";

export type YouResearchEffort = "lite" | "standard" | "deep";

export interface YouApiSource {
  url: string;
  title?: string;
  snippets?: string[];
}

export interface YouResearchApiResponse {
  output?: {
    content?: string;
    content_type?: string;
    sources?: YouApiSource[];
  };
}

export class YouApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "YouApiError";
    this.status = status;
    this.code = code;
  }
}

export function mapDepthToEffort(depth: ResearchDepth): YouResearchEffort {
  switch (depth) {
    case "quick":
      return "lite";
    case "deep":
      return "deep";
    case "standard":
    default:
      return "standard";
  }
}

export async function callYouResearchApi(
  query: string,
  depth: ResearchDepth
): Promise<YouResearchApiResponse> {
  const apiKey = process.env.YDC_API_KEY?.trim();
  if (!apiKey) {
    throw new YouApiError(
      "YDC_API_KEY is not configured on the server. Add it to .env.local to enable live research.",
      503,
      "API_KEY_MISSING"
    );
  }

  const effort = mapDepthToEffort(depth);
  const timeoutMs = depth === "deep" ? 120_000 : 60_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch("https://api.you.com/v1/research", {
      method: "POST",
      headers: {
        "X-API-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: query,
        research_effort: effort,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new YouApiError(
          "You.com API authentication failed. Please verify YDC_API_KEY on the server.",
          401,
          "UPSTREAM_AUTH_ERROR"
        );
      }
      if (response.status === 429) {
        throw new YouApiError(
          "You.com API rate limit reached. Please wait a moment and try again.",
          429,
          "UPSTREAM_RATE_LIMIT"
        );
      }
      if (response.status === 422) {
        throw new YouApiError(
          "The research query could not be processed by the You.com Research API.",
          422,
          "UPSTREAM_VALIDATION_ERROR"
        );
      }
      throw new YouApiError(
        `You.com Research API returned status ${response.status}.`,
        502,
        "UPSTREAM_ERROR"
      );
    }

    const data = (await response.json()) as YouResearchApiResponse;
    return data;
  } catch (err) {
    if (err instanceof YouApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new YouApiError(
        `Research request timed out after ${Math.round(timeoutMs / 1000)}s. Try a narrower query or Quick depth.`,
        504,
        "UPSTREAM_TIMEOUT"
      );
    }
    throw new YouApiError(
      "Unable to reach You.com Research API. Check server network connectivity.",
      502,
      "UPSTREAM_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}
