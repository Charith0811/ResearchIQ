import type {
  ContradictionItem,
  EvidenceAssessment,
  ExtractedFinding,
  FindingCategory,
  ResearchIntelligence,
  ResearchSource,
} from "@/types/research";

const CONTRAST_SPLIT_REGEX =
  /\b(however|although|whereas|on the other hand|in contrast|conversely|yet|but)\b/i;

const CONFLICT_MARKER_REGEX =
  /\b(however|although|whereas|on the other hand|in contrast|conversely|disagree|conflicting|contradict|mixed evidence|uncertain|debated|disputed)\b/i;

const QUANTITATIVE_REGEX =
  /\b(\d+%|\$\d+|\d+\s*(million|billion|gw|mw|twh|ms|gb|tb|x|times|years?|months?))\b/i;

const RISK_REGEX =
  /\b(risk|limitation|challenge|bottleneck|drawback|cost|expensive|concern|fail|delay|insufficient|lack|barrier)\b/i;

const OUTLOOK_REGEX =
  /\b(202[6-9]|203\d|future|forecast|target|roadmap|expected|projected|timeline|by\s+20\d{2})\b/i;

function extractRawCitations(text: string): number[] {
  const found: number[] = [];
  const doubleRegex = /\[\[([\d,\s]+)\]\]/g;
  let match: RegExpExecArray | null;

  while ((match = doubleRegex.exec(text)) !== null) {
    for (const part of match[1].split(",")) {
      const n = Number(part.trim());
      if (Number.isInteger(n) && n > 0 && !found.includes(n)) {
        found.push(n);
      }
    }
  }

  const singleRegex = /\[(\d+)\]/g;
  while ((match = singleRegex.exec(text)) !== null) {
    const n = Number(match[1]);
    if (Number.isInteger(n) && n > 0 && !found.includes(n)) {
      found.push(n);
    }
  }

  return found;
}

function cleanClaimText(text: string): string {
  return text
    .replace(/^(?:[-*•]|\d+\.)\s+/, "")
    .replace(/^#{1,4}\s+/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s*\[\[[\d,\s]+\]\]/g, "")
    .replace(/\s*\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function categorizeClaim(claim: string): FindingCategory {
  if (RISK_REGEX.test(claim)) return "Risks & Limitations";
  if (OUTLOOK_REGEX.test(claim)) return "Outlook & Timeline";
  if (QUANTITATIVE_REGEX.test(claim)) return "Quantitative & Metrics";
  return "Core Findings";
}

function splitCandidateUnits(markdown: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const units: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^#{1,4}\s+/.test(line)) continue;

    if (/^(?:[-*•]|\d+\.)\s+/.test(line)) {
      units.push(line);
      continue;
    }

    const sentences = line
      .split(/(?<=[.!?])\s+(?=[A-Z0-9*])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 25);
    units.push(...sentences);
  }

  return units;
}

function assessFinding(
  supportingCount: number,
  contradictingCount: number,
  hasConflictLanguage: boolean
): EvidenceAssessment {
  if (supportingCount === 0) return "Insufficient evidence";
  if (contradictingCount > 0 || hasConflictLanguage) return "Conflicting evidence";
  if (supportingCount >= 2) return "Strongly supported";
  return "Partially supported";
}

function detectContradictions(
  units: { raw: string; clean: string; validCitations: number[] }[]
): ContradictionItem[] {
  const contradictions: ContradictionItem[] = [];

  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (!CONFLICT_MARKER_REGEX.test(unit.raw)) continue;

    const splitMatch = unit.raw.match(CONTRAST_SPLIT_REGEX);
    if (!splitMatch || splitMatch.index === undefined) continue;

    const rawA = unit.raw.slice(0, splitMatch.index).trim();
    const rawB = unit.raw.slice(splitMatch.index).trim();
    const claimA = cleanClaimText(rawA);
    const claimB = cleanClaimText(rawB);

    if (claimA.length < 15 || claimB.length < 15) continue;

    const sourcesA = extractRawCitations(rawA).filter((n) =>
      unit.validCitations.includes(n)
    );
    const sourcesB = extractRawCitations(rawB).filter((n) =>
      unit.validCitations.includes(n)
    );

    const effectiveSourcesA = sourcesA.length > 0 ? sourcesA : unit.validCitations;
    const effectiveSourcesB = sourcesB.length > 0 ? sourcesB : unit.validCitations;

    const sameSources =
      effectiveSourcesA.length > 0 &&
      effectiveSourcesA.every((s) => effectiveSourcesB.includes(s)) &&
      effectiveSourcesB.every((s) => effectiveSourcesA.includes(s));

    contradictions.push({
      id: `conflict-${i + 1}`,
      topic: categorizeClaim(unit.clean),
      claimA,
      claimB,
      sourcesA: effectiveSourcesA,
      sourcesB: effectiveSourcesB,
      explanation: sameSources
        ? "The synthesized source material presents a tension or trade-off between these two conditions."
        : "Different cited sources emphasize contrasting outcomes, timelines, or constraints.",
      unresolved: true,
    });
  }

  return contradictions;
}

export function analyzeResearchEvidence(
  content: string,
  sources: ResearchSource[]
): ResearchIntelligence {
  const validPositions = new Set(sources.map((s) => s.position));
  const rawUnits = splitCandidateUnits(content);

  let validatedCitationCount = 0;
  let invalidCitationCount = 0;

  const parsedUnits = rawUnits
    .map((raw) => {
      const allCitations = extractRawCitations(raw);
      const validCitations = allCitations.filter((n) => validPositions.has(n));
      const invalidCitations = allCitations.filter((n) => !validPositions.has(n));
      validatedCitationCount += validCitations.length;
      invalidCitationCount += invalidCitations.length;

      return {
        raw,
        clean: cleanClaimText(raw),
        validCitations,
        invalidCitations,
      };
    })
    .filter((u) => u.clean.length >= 20);

  const contradictions = detectContradictions(parsedUnits);

  const findings: ExtractedFinding[] = parsedUnits.slice(0, 12).map((u, idx) => {
    const hasConflict = CONFLICT_MARKER_REGEX.test(u.raw);
    const matchingConflict = contradictions.find(
      (c) => u.clean.includes(c.claimA) || u.clean.includes(c.claimB)
    );
    const contradictingPositions = matchingConflict
      ? matchingConflict.sourcesB.filter((s) => !u.validCitations.includes(s))
      : [];

    const assessment = assessFinding(
      u.validCitations.length,
      contradictingPositions.length,
      hasConflict
    );

    return {
      id: `finding-${idx + 1}`,
      claim: u.clean,
      category: categorizeClaim(u.clean),
      supportingPositions: u.validCitations,
      contradictingPositions,
      invalidCitations: u.invalidCitations,
      assessment,
    };
  });

  const unsupportedClaimsCount = findings.filter(
    (f) => f.assessment === "Insufficient evidence"
  ).length;

  let overallAssessment: EvidenceAssessment = "Insufficient evidence";
  if (sources.length > 0 && findings.length > 0) {
    const strongCount = findings.filter(
      (f) => f.assessment === "Strongly supported"
    ).length;
    if (contradictions.length > 0) {
      overallAssessment = "Conflicting evidence";
    } else if (strongCount >= Math.ceil(findings.length / 2)) {
      overallAssessment = "Strongly supported";
    } else if (findings.some((f) => f.supportingPositions.length > 0)) {
      overallAssessment = "Partially supported";
    }
  }

  return {
    overallAssessment,
    findings,
    contradictions,
    unsupportedClaimsCount,
    validatedCitationCount,
    invalidCitationCount,
  };
}
