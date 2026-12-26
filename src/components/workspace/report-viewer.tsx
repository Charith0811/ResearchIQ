"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HelpCircle,
  Pencil,
  RefreshCw,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  EvidenceConfidence,
  ReportSection,
  ReportSectionKey,
  ResearchSource,
} from "@/types/research";

interface ReportViewerProps {
  sections: ReportSection[];
  sources: ResearchSource[];
  onCitationClick: (position: number) => void;
  onUpdateSection?: (sectionKey: ReportSectionKey, content: string) => void;
  onRegenerateSection?: (
    sectionKey: ReportSectionKey,
    sectionTitle: string
  ) => Promise<void>;
}

function EvidenceBadge({ type }: { type?: EvidenceConfidence }) {
  if (!type) return null;
  if (type === "confirmed") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Confirmed Findings
      </Badge>
    );
  }
  if (type === "conflicting") {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Conflicting Claims
      </Badge>
    );
  }
  return (
    <Badge variant="outline">
      <HelpCircle className="h-3 w-3" aria-hidden="true" />
      Unverified / Limitations
    </Badge>
  );
}

function renderCitationButtons(
  positions: number[],
  validPositions: Set<number>,
  onCitationClick: (position: number) => void,
  keyPrefix: string
) {
  return positions.map((pos, i) => {
    if (!validPositions.has(pos)) {
      return (
        <span
          key={`${keyPrefix}-invalid-${i}`}
          className="mx-0.5 inline-flex items-center rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-300 border border-red-500/30"
          title="Unverified citation reference"
        >
          [{pos} — unverified]
        </span>
      );
    }
    return (
      <button
        key={`${keyPrefix}-cit-${pos}-${i}`}
        type="button"
        onClick={() => onCitationClick(pos)}
        className="mx-0.5 inline-flex items-center rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 hover:bg-purple-500/35 transition-colors cursor-pointer align-baseline"
        aria-label={`Jump to source ${pos}`}
      >
        [{pos}]
      </button>
    );
  });
}

function renderInlineFormatting(
  text: string,
  validPositions: Set<number>,
  onCitationClick: (position: number) => void,
  keyPrefix: string
): React.ReactNode[] {
  const tokenRegex = /(\[\[[\d,\s]+\]\]|\[\d+\]|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    const doubleCit = part.match(/^\[\[([\d,\s]+)\]\]$/);
    if (doubleCit) {
      const nums = doubleCit[1]
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      return (
        <React.Fragment key={`${keyPrefix}-${idx}`}>
          {renderCitationButtons(
            nums,
            validPositions,
            onCitationClick,
            `${keyPrefix}-${idx}`
          )}
        </React.Fragment>
      );
    }

    const singleCit = part.match(/^\[(\d+)\]$/);
    if (singleCit) {
      const pos = Number(singleCit[1]);
      return (
        <React.Fragment key={`${keyPrefix}-${idx}`}>
          {renderCitationButtons(
            [pos],
            validPositions,
            onCitationClick,
            `${keyPrefix}-${idx}`
          )}
        </React.Fragment>
      );
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-white">
          {renderInlineFormatting(
            part.slice(2, -2),
            validPositions,
            onCitationClick,
            `${keyPrefix}-b-${idx}`
          )}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="rounded bg-[#181a26] px-1.5 py-0.5 font-mono text-xs text-purple-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
  });
}

function renderMarkdownBlock(
  content: string,
  validPositions: Set<number>,
  onCitationClick: (position: number) => void,
  sectionKey: string
) {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyIdx: number) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul
        key={`${sectionKey}-ul-${keyIdx}`}
        className="list-disc pl-5 space-y-1.5 my-2"
      >
        {listItems.map((item, idx) => (
          <li key={`${sectionKey}-li-${keyIdx}-${idx}`} className="leading-relaxed">
            {renderInlineFormatting(
              item,
              validPositions,
              onCitationClick,
              `${sectionKey}-li-${keyIdx}-${idx}`
            )}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = line.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(idx);

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      elements.push(
        <h4
          key={`${sectionKey}-h-${idx}`}
          className="mt-3 mb-1.5 text-sm font-semibold text-purple-200"
        >
          {renderInlineFormatting(
            headingMatch[1],
            validPositions,
            onCitationClick,
            `${sectionKey}-h-${idx}`
          )}
        </h4>
      );
      return;
    }

    elements.push(
      <p
        key={`${sectionKey}-p-${idx}`}
        className="leading-relaxed my-2 first:mt-0 last:mb-0"
      >
        {renderInlineFormatting(
          line,
          validPositions,
          onCitationClick,
          `${sectionKey}-p-${idx}`
        )}
      </p>
    );
  });

  flushList(lines.length);
  return elements;
}

export function ReportViewer({
  sections,
  sources,
  onCitationClick,
  onUpdateSection,
  onRegenerateSection,
}: ReportViewerProps) {
  const validPositions = new Set(sources.map((s) => s.position));
  const [editingKey, setEditingKey] = useState<ReportSectionKey | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [regeneratingKey, setRegeneratingKey] =
    useState<ReportSectionKey | null>(null);

  const startEditing = (section: ReportSection) => {
    setEditingKey(section.key);
    setDraftContent(section.content);
  };

  const saveEdit = (sectionKey: ReportSectionKey) => {
    onUpdateSection?.(sectionKey, draftContent);
    setEditingKey(null);
  };

  const handleRegenerate = async (section: ReportSection) => {
    if (!onRegenerateSection || regeneratingKey) return;
    setRegeneratingKey(section.key);
    try {
      await onRegenerateSection(section.key, section.title);
    } finally {
      setRegeneratingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Section Navigation */}
      <nav
        aria-label="Report sections"
        className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-[#252838] bg-[#0f1017] p-2 no-print"
      >
        {sections.map((section) => (
          <a
            key={`nav-${section.key}`}
            href={`#report-section-${section.key}`}
            className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-[#161822] hover:text-white transition-colors"
          >
            {section.title}
          </a>
        ))}
      </nav>

      {sections.map((section) => {
        const isEditing = editingKey === section.key;
        const isRegenerating = regeneratingKey === section.key;
        const canEdit = Boolean(onUpdateSection) && section.key !== "references";
        const canRegenerate =
          Boolean(onRegenerateSection) && section.key !== "references";

        return (
          <Card
            key={section.key}
            id={`report-section-${section.key}`}
            className="border-[#222536] bg-[#0f1017] scroll-mt-6"
          >
            <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base sm:text-lg text-white">
                  {section.title}
                </CardTitle>
                <EvidenceBadge type={section.evidenceType} />
              </div>

              {(canEdit || canRegenerate) && (
                <div className="flex items-center gap-1.5 no-print">
                  {canEdit && !isEditing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditing(section)}
                      aria-label={`Edit ${section.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                  )}
                  {canRegenerate && !isEditing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={Boolean(regeneratingKey)}
                      onClick={() => void handleRegenerate(section)}
                      aria-label={`Regenerate ${section.title}`}
                    >
                      <RefreshCw
                        className={
                          isRegenerating
                            ? "h-3.5 w-3.5 animate-spin"
                            : "h-3.5 w-3.5"
                        }
                        aria-hidden="true"
                      />
                      {isRegenerating ? "Regenerating..." : "Regenerate"}
                    </Button>
                  )}
                </div>
              )}
            </CardHeader>

            <CardContent className="text-sm text-zinc-300">
              {isEditing ? (
                <div className="space-y-3">
                  <textarea
                    rows={6}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    aria-label={`Edit ${section.title} content`}
                    className="w-full rounded-xl border border-[#252838] bg-[#090a0f] p-3 text-sm text-zinc-100 focus:border-purple-500 focus:outline-none"
                  />
                  {sources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                      <span>Insert citation:</span>
                      {sources.map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() =>
                            setDraftContent((prev) => `${prev} [${src.position}]`)
                          }
                          className="rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 hover:bg-purple-500/35 cursor-pointer"
                          title={src.title}
                        >
                          [{src.position}]
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => saveEdit(section.key)}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save Changes
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditingKey(null)}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                renderMarkdownBlock(
                  section.content,
                  validPositions,
                  onCitationClick,
                  section.key
                )
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
