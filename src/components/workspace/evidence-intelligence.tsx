"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  HelpCircle,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { analyzeResearchEvidence } from "@/lib/evidence-engine";
import type {
  EvidenceAssessment,
  ExtractedFinding,
  ResearchReport,
  ResearchSource,
} from "@/types/research";

interface EvidenceIntelligenceProps {
  report: ResearchReport;
  onCitationClick: (position: number) => void;
}

function AssessmentBadge({ assessment }: { assessment: EvidenceAssessment }) {
  switch (assessment) {
    case "Strongly supported":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Strongly supported
        </Badge>
      );
    case "Partially supported":
      return (
        <Badge variant="default">
          <Layers className="h-3 w-3" aria-hidden="true" />
          Partially supported
        </Badge>
      );
    case "Conflicting evidence":
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Conflicting evidence
        </Badge>
      );
    case "Insufficient evidence":
    default:
      return (
        <Badge variant="destructive">
          <HelpCircle className="h-3 w-3" aria-hidden="true" />
          Insufficient evidence
        </Badge>
      );
  }
}

export function EvidenceIntelligence({
  report,
  onCitationClick,
}: EvidenceIntelligenceProps) {
  const intelligence = useMemo(() => {
    if (report.intelligence) return report.intelligence;
    const text =
      report.rawMarkdown ||
      report.sections
        .filter((s) => s.key !== "references")
        .map((s) => s.content)
        .join("\n");
    return analyzeResearchEvidence(text, report.sources);
  }, [report]);

  const sourceByPos = useMemo(() => {
    const map = new Map<number, ResearchSource>();
    for (const s of report.sources) {
      map.set(s.position, s);
    }
    return map;
  }, [report.sources]);

  const groupedFindings = useMemo(() => {
    const groups = new Map<string, ExtractedFinding[]>();
    for (const finding of intelligence.findings) {
      const list = groups.get(finding.category) ?? [];
      list.push(finding);
      groups.set(finding.category, list);
    }
    return Array.from(groups.entries());
  }, [intelligence.findings]);

  return (
    <div className="space-y-6">
      {/* A. Research Overview */}
      <section id="section-overview" aria-label="Research Overview">
        <Card className="border-purple-500/25 bg-[#0f1017]">
          <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg text-white">
              A. Research Overview
            </CardTitle>
            <AssessmentBadge assessment={intelligence.overallAssessment} />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#222536] bg-[#0b0c12] p-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Extracted Findings
                </div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {intelligence.findings.length}
                </div>
              </div>
              <div className="rounded-lg border border-[#222536] bg-[#0b0c12] p-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Validated Citations
                </div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {intelligence.validatedCitationCount}
                </div>
              </div>
              <div className="rounded-lg border border-[#222536] bg-[#0b0c12] p-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Contradictions
                </div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {intelligence.contradictions.length}
                </div>
              </div>
              <div className="rounded-lg border border-[#222536] bg-[#0b0c12] p-3">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Unsupported Claims
                </div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {intelligence.unsupportedClaimsCount}
                </div>
              </div>
            </div>

            {intelligence.invalidCitationCount > 0 && (
              <p className="text-xs text-amber-300">
                Note: {intelligence.invalidCitationCount} citation marker(s) could not be matched to a returned source and were excluded from support counts.
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* B. Key Findings */}
      <section id="section-findings" aria-label="Key Findings">
        <Card className="border-[#222536] bg-[#0f1017]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base sm:text-lg text-white">
              B. Key Findings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {groupedFindings.length === 0 ? (
              <p className="text-sm text-zinc-400">
                Insufficient evidence returned to extract structured findings.
              </p>
            ) : (
              groupedFindings.map(([category, items]) => (
                <div key={category} className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                    {category}
                  </h4>
                  <ul className="space-y-2.5">
                    {items.map((finding) => (
                      <li
                        key={finding.id}
                        className="rounded-xl border border-[#222536] bg-[#0b0c12] p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-sm text-zinc-200 leading-relaxed flex-1">
                            {finding.claim}
                          </p>
                          <AssessmentBadge assessment={finding.assessment} />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                          <span>Sources:</span>
                          {finding.supportingPositions.length === 0 ? (
                            <span className="text-red-300">
                              No verified source citations
                            </span>
                          ) : (
                            finding.supportingPositions.map((pos) => (
                              <button
                                key={pos}
                                type="button"
                                onClick={() => onCitationClick(pos)}
                                className="rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 hover:bg-purple-500/35 cursor-pointer"
                              >
                                [{pos}]
                              </button>
                            ))
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* C. Source Comparison */}
      <section id="section-comparison" aria-label="Source Comparison">
        <Card className="border-[#222536] bg-[#0f1017]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-white">
              <GitCompare className="h-4 w-4 text-purple-400" aria-hidden="true" />
              C. Source Comparison
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {intelligence.findings.length === 0 ? (
              <p className="text-sm text-zinc-400">
                No findings available for source comparison.
              </p>
            ) : (
              intelligence.findings.slice(0, 6).map((finding) => (
                <div
                  key={`cmp-${finding.id}`}
                  className="rounded-xl border border-[#222536] bg-[#0b0c12] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-medium text-white leading-snug flex-1">
                      {finding.claim}
                    </p>
                    <AssessmentBadge assessment={finding.assessment} />
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-2">
                      <div className="text-xs font-semibold text-emerald-300">
                        Supporting Sources ({finding.supportingPositions.length})
                      </div>
                      {finding.supportingPositions.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No supporting sources cited.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {finding.supportingPositions.map((pos) => {
                            const src = sourceByPos.get(pos);
                            if (!src) return null;
                            return (
                              <li key={pos} className="text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-zinc-200 truncate">
                                    [{pos}] {src.title}
                                  </span>
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-purple-300 hover:underline shrink-0"
                                  >
                                    {src.domain}
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                </div>
                                {src.excerpt && (
                                  <p className="text-zinc-400 line-clamp-2">
                                    {src.excerpt}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-2">
                      <div className="text-xs font-semibold text-amber-300">
                        Contradicting Sources ({finding.contradictingPositions.length})
                      </div>
                      {finding.contradictingPositions.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No contradicting sources identified for this claim.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {finding.contradictingPositions.map((pos) => {
                            const src = sourceByPos.get(pos);
                            if (!src) return null;
                            return (
                              <li key={pos} className="text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-zinc-200 truncate">
                                    [{pos}] {src.title}
                                  </span>
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-purple-300 hover:underline shrink-0"
                                  >
                                    {src.domain}
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                </div>
                                {src.excerpt && (
                                  <p className="text-zinc-400 line-clamp-2">
                                    {src.excerpt}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* D. Conflicting Evidence */}
      <section id="section-conflicts" aria-label="Conflicting Evidence">
        <Card className="border-[#222536] bg-[#0f1017]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-white">
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
              D. Conflicting Evidence
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {intelligence.contradictions.length === 0 ? (
              <p className="text-sm text-zinc-400">
                No evidence-based contradictions were detected in the returned sources.
              </p>
            ) : (
              intelligence.contradictions.map((conflict) => (
                <div
                  key={conflict.id}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      {conflict.topic}
                    </span>
                    {conflict.unresolved && (
                      <Badge variant="warning">Unresolved Disagreement</Badge>
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-[#252838] bg-[#0b0c12] p-3 space-y-1.5">
                      <div className="text-xs font-medium text-zinc-400">
                        Position A
                      </div>
                      <p className="text-sm text-zinc-200">{conflict.claimA}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {conflict.sourcesA.map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => onCitationClick(pos)}
                            className="rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 cursor-pointer"
                          >
                            [{pos}]
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#252838] bg-[#0b0c12] p-3 space-y-1.5">
                      <div className="text-xs font-medium text-zinc-400">
                        Position B
                      </div>
                      <p className="text-sm text-zinc-200">{conflict.claimB}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {conflict.sourcesB.map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => onCitationClick(pos)}
                            className="rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 cursor-pointer"
                          >
                            [{pos}]
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-300">
                    <span className="font-semibold text-zinc-100">Why they differ: </span>
                    {conflict.explanation}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
