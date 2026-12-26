import { analyzeResearchEvidence } from "@/lib/evidence-engine";
import { extractDomain } from "@/lib/utils";
import type { YouApiSource } from "@/lib/you-research";
import type {
  ReportSection,
  ReportSectionKey,
  ResearchDepth,
  ResearchReport,
  ResearchSource,
} from "@/types/research";

const SECTION_MATCHERS: { key: ReportSectionKey; title: string; patterns: RegExp[] }[] = [
  {
    key: "executive_summary",
    title: "Executive Summary",
    patterns: [/executive\s*summary/i, /^summary$/i, /^overview$/i],
  },
  {
    key: "introduction",
    title: "Introduction",
    patterns: [/^introduction$/i, /^background$/i, /^context$/i],
  },
  {
    key: "key_findings",
    title: "Key Findings",
    patterns: [/key\s*findings/i, /^findings$/i, /^highlights$/i],
  },
  {
    key: "detailed_analysis",
    title: "Detailed Analysis",
    patterns: [/detailed\s*analysis/i, /^analysis$/i, /^deep\s*dive$/i],
  },
  {
    key: "different_perspectives",
    title: "Different Perspectives",
    patterns: [/different\s*perspectives/i, /perspectives/i, /viewpoints/i],
  },
  {
    key: "conflicting_evidence",
    title: "Conflicting Evidence",
    patterns: [/conflicting\s*evidence/i, /contradictions/i, /disagreements/i],
  },
  {
    key: "limitations",
    title: "Limitations",
    patterns: [/^limitations$/i, /gaps/i, /caveats/i],
  },
  {
    key: "conclusion",
    title: "Conclusion",
    patterns: [/^conclusion$/i, /^takeaways$/i],
  },
];

/**
 * Extracts all cited source positions from text, supporting both `[1]` and `[[1, 2]]`.
 */
export function extractCitedPositions(text: string): number[] {
  const found = new Set<number>();
  const doubleBracketRegex = /\[\[([\d,\s]+)\]\]/g;
  let match: RegExpExecArray | null;

  while ((match = doubleBracketRegex.exec(text)) !== null) {
    const nums = match[1]
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    for (const n of nums) found.add(n);
  }

  const singleBracketRegex = /\[(\d+)\]/g;
  while ((match = singleBracketRegex.exec(text)) !== null) {
    const n = Number(match[1]);
    if (Number.isInteger(n) && n > 0) found.add(n);
  }

  return Array.from(found).sort((a, b) => a - b);
}

function splitMarkdownByHeadings(
  markdown: string
): { heading: string; body: string }[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: { heading: string; body: string }[] = [];
  let currentHeading = "";
  let currentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      if (currentLines.join("\n").trim()) {
        blocks.push({
          heading: currentHeading,
          body: currentLines.join("\n").trim(),
        });
      }
      currentHeading = headingMatch[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.join("\n").trim()) {
    blocks.push({
      heading: currentHeading,
      body: currentLines.join("\n").trim(),
    });
  }

  return blocks;
}

function detectConflictSentences(text: string): string[] {
  const contrastPattern =
    /\b(however|although|whereas|on the other hand|in contrast|conversely|disagree|conflicting|mixed evidence|uncertain|debated)\b/i;
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && contrastPattern.test(s));
}

function buildFollowUpQuestions(query: string, depth: ResearchDepth): string[] {
  const clean = query.replace(/[?]+$/, "").trim();
  const shortTopic = clean.length > 72 ? `${clean.slice(0, 72)}...` : clean;
  const suggestions = [
    `What primary data or peer-reviewed studies support the claims about "${shortTopic}"?`,
    `What are the main counterarguments or risks regarding "${shortTopic}"?`,
  ];
  if (depth !== "deep") {
    suggestions.push(`Investigate "${shortTopic}" in greater depth with more sources.`);
  }
  return suggestions;
}

/**
 * Normalizes You.com Research API output into structured report sections
 * without fabricating URLs, citations, or claims.
 */
export function buildReportFromYouResponse(params: {
  id: string;
  query: string;
  depth: ResearchDepth;
  content: string;
  rawSources: YouApiSource[];
}): ResearchReport {
  const { id, query, depth, content, rawSources } = params;
  const trimmedContent = content.trim();

  const sources: ResearchSource[] = rawSources
    .filter((src) => typeof src.url === "string" && src.url.trim().length > 0)
    .map((src, index) => {
      const url = src.url.trim();
      const domain = extractDomain(url);
      const excerpt =
        Array.isArray(src.snippets) && src.snippets.length > 0
          ? src.snippets.filter(Boolean).join(" ").trim()
          : undefined;

      return {
        id: `${id}-src-${index + 1}`,
        position: index + 1,
        title: src.title?.trim() || domain,
        domain,
        url,
        excerpt,
      };
    });

  if (!trimmedContent) {
    return {
      id,
      query,
      depth,
      createdAt: new Date().toISOString(),
      isSampleData: false,
      sections: [
        {
          key: "limitations",
          title: "Insufficient Evidence",
          evidenceType: "unverified",
          content:
            "The You.com Research API returned an empty response for this query. Try rephrasing your question or increasing the research depth.",
        },
      ],
      sources,
      followUpQuestions: buildFollowUpQuestions(query, depth),
      rawMarkdown: "",
      intelligence: analyzeResearchEvidence("", sources),
    };
  }

  const blocks = splitMarkdownByHeadings(trimmedContent);
  const sectionMap = new Map<ReportSectionKey, string[]>();

  const unmatchedBlocks: string[] = [];
  for (const block of blocks) {
    const matched = SECTION_MATCHERS.find((m) =>
      m.patterns.some((p) => p.test(block.heading))
    );
    if (matched) {
      const existing = sectionMap.get(matched.key) ?? [];
      existing.push(block.body);
      sectionMap.set(matched.key, existing);
    } else {
      const formatted = block.heading
        ? `### ${block.heading}\n${block.body}`
        : block.body;
      unmatchedBlocks.push(formatted);
    }
  }

  const sections: ReportSection[] = [];
  const intelligence = analyzeResearchEvidence(trimmedContent, sources);

  if (sectionMap.has("executive_summary")) {
    sections.push({
      key: "executive_summary",
      title: "Executive Summary",
      evidenceType: sources.length > 0 ? "confirmed" : "unverified",
      content: sectionMap.get("executive_summary")!.join("\n\n"),
    });
  } else if (unmatchedBlocks.length > 0) {
    sections.push({
      key: "executive_summary",
      title: "Executive Summary",
      evidenceType: sources.length > 0 ? "confirmed" : "unverified",
      content: unmatchedBlocks[0],
    });
  }

  sections.push({
    key: "introduction",
    title: "Introduction",
    content:
      sectionMap.get("introduction")?.join("\n\n") ||
      `This report investigates: "${query}" using live web retrieval and multi-source synthesis at ${depth} research depth.`,
  });

  sections.push({
    key: "research_methodology",
    title: "Research Methodology",
    content: `Executed via the You.com Research API (${depth === "quick" ? "lite" : depth} effort tier) for "${query}". Retrieved ${sources.length} source(s) across ${new Set(sources.map((s) => s.domain)).size} unique domain(s), validated ${intelligence.validatedCitationCount} inline citation(s) against returned URLs, and flagged ${intelligence.unsupportedClaimsCount} unsupported claim(s).`,
  });

  const keyFindingsContent =
    sectionMap.get("key_findings")?.join("\n\n") ||
    (intelligence.findings.length > 0
      ? intelligence.findings
          .slice(0, 6)
          .map((f) => {
            const cits = f.supportingPositions.map((p) => `[${p}]`).join("");
            const tag =
              f.assessment === "Insufficient evidence"
                ? " [Unsupported — Insufficient evidence]"
                : "";
            return `• ${f.claim}${cits ? ` ${cits}` : ""}${tag}`;
          })
          .join("\n")
      : "Insufficient evidence returned to extract key findings.");

  sections.push({
    key: "key_findings",
    title: "Key Findings",
    evidenceType: sources.length > 0 ? "confirmed" : "unverified",
    content: keyFindingsContent,
  });

  const remainingUnmatched =
    sectionMap.has("executive_summary") ? unmatchedBlocks : unmatchedBlocks.slice(1);

  sections.push({
    key: "detailed_analysis",
    title: "Detailed Analysis",
    content:
      [...(sectionMap.get("detailed_analysis") ?? []), ...remainingUnmatched]
        .join("\n\n")
        .trim() || trimmedContent,
  });

  const comparisonSummary =
    sources.length > 0
      ? intelligence.findings
          .slice(0, 5)
          .map((f) => {
            const supportText =
              f.supportingPositions.length > 0
                ? f.supportingPositions
                    .map((p) => {
                      const s = sources.find((src) => src.position === p);
                      return s ? `[${p}] ${s.domain}` : `[${p}]`;
                    })
                    .join(", ")
                : "No supporting sources";
            return `• ${f.claim} — Supported by: ${supportText} (${f.assessment})`;
          })
          .join("\n")
      : "Insufficient sources returned to perform cross-source comparison.";

  sections.push({
    key: "source_comparison",
    title: "Source Comparison",
    content: comparisonSummary,
  });

  if (sectionMap.has("different_perspectives")) {
    sections.push({
      key: "different_perspectives",
      title: "Different Perspectives",
      content: sectionMap.get("different_perspectives")!.join("\n\n"),
    });
  }

  const conflictSentences = detectConflictSentences(trimmedContent);
  if (sectionMap.has("conflicting_evidence")) {
    sections.push({
      key: "conflicting_evidence",
      title: "Conflicting Evidence",
      evidenceType: "conflicting",
      content: sectionMap.get("conflicting_evidence")!.join("\n\n"),
    });
  } else if (conflictSentences.length > 0) {
    sections.push({
      key: "conflicting_evidence",
      title: "Conflicting Evidence",
      evidenceType: "conflicting",
      content: conflictSentences.map((s) => `• ${s}`).join("\n"),
    });
  } else {
    sections.push({
      key: "conflicting_evidence",
      title: "Conflicting Evidence",
      evidenceType: "unverified",
      content:
        "No explicit conflicting claims were surfaced in the returned synthesis. Use Deep research depth or follow-up queries to probe opposing viewpoints.",
    });
  }

  const limitationsText =
    sectionMap.get("limitations")?.join("\n\n") ||
    (sources.length === 0
      ? "Insufficient external source references were returned for independent verification."
      : `Synthesized from ${sources.length} returned source(s) at ${depth} depth. ${intelligence.unsupportedClaimsCount > 0 ? `${intelligence.unsupportedClaimsCount} claim(s) lacked direct source citations and are marked as insufficient evidence. ` : ""}Verify primary data in the Evidence Explorer before citing in critical decisions.`);

  sections.push({
    key: "limitations",
    title: "Limitations",
    evidenceType: sources.length === 0 ? "unverified" : undefined,
    content: limitationsText,
  });

  sections.push({
    key: "conclusion",
    title: "Conclusion",
    content:
      sectionMap.get("conclusion")?.join("\n\n") ||
      (sources.length > 0
        ? `Based on ${sources.length} retrieved source(s), the overall evidence assessment is "${intelligence.overallAssessment}". Review the Source Comparison and Conflicting Evidence sections for nuances.`
        : "Insufficient evidence was returned to draw a supported conclusion."),
  });

  sections.push({
    key: "references",
    title: "F. References",
    content:
      sources.length > 0
        ? sources
            .map((s) => `[${s.position}] ${s.title} (${s.domain}) — ${s.url}`)
            .join("\n")
        : "No external references were returned.",
  });

  return {
    id,
    query,
    depth,
    createdAt: new Date().toISOString(),
    isSampleData: false,
    sections,
    sources,
    followUpQuestions: buildFollowUpQuestions(query, depth),
    rawMarkdown: trimmedContent,
    intelligence,
  };
}
