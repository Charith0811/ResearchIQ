"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EvidenceIntelligence } from "@/components/workspace/evidence-intelligence";
import { FollowUpAssistant } from "@/components/workspace/follow-up-assistant";
import { ReportViewer } from "@/components/workspace/report-viewer";
import { ResearchStages } from "@/components/workspace/research-stages";
import { SourceExplorer } from "@/components/workspace/source-explorer";
import { useResearch } from "@/context/research-context";
import { exportReportAsPdf } from "@/lib/pdf-export";
import { extractCitedPositions } from "@/lib/report-parser";
import { formatRelativeDate } from "@/lib/utils";

export default function WorkspacePage() {
  const {
    reports,
    history,
    activeReportId,
    settings,
    toggleSaveReport,
    isResearching,
    researchStageIndex,
    researchError,
    pendingQuery,
    clearResearchError,
    runLiveResearch,
    updateReportSection,
    regenerateReportSection,
    askFollowUpQuestion,
  } = useResearch();

  const report = reports[activeReportId] ?? Object.values(reports)[0];
  const historyItem = history.find((item) => item.id === report?.id);
  const isSaved = historyItem?.isSaved ?? false;

  const [highlightedSource, setHighlightedSource] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const citedPositions = useMemo(() => {
    if (!report) return [];
    const allText = report.sections
      .filter((s) => s.key !== "references")
      .map((s) => s.content)
      .join("\n");
    return extractCitedPositions(allText);
  }, [report]);

  const uniqueDomainCount = useMemo(() => {
    if (!report) return 0;
    return new Set(report.sources.map((s) => s.domain)).size;
  }, [report]);

  const handleCitationClick = (position: number) => {
    setHighlightedSource(position);
    const el = document.getElementById(`source-${position}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const buildExportMarkdown = () => {
    if (!report) return "";
    const parts = [
      `# ${report.query}`,
      `Depth: ${report.depth} | Date: ${formatRelativeDate(report.createdAt)}`,
      "",
      ...report.sections
        .filter((s) => s.key !== "references")
        .map((s) => `## ${s.title}\n${s.content}\n`),
    ];

    if (settings.includeSourcesInExport && report.sources.length > 0) {
      parts.push(
        "## References",
        ...report.sources.map(
          (src) => `[${src.position}] ${src.title} (${src.domain}) — ${src.url}`
        )
      );
    }

    return parts.join("\n");
  };

  const handleCopyReport = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(buildExportMarkdown());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const blob = new Blob([buildExportMarkdown()], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `researchiq-${report.id}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    if (!report || isExportingPdf) return;
    setExportError(null);
    setIsExportingPdf(true);
    try {
      exportReportAsPdf(report);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Failed to generate PDF export."
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleRegenerate = () => {
    if (!report || isResearching) return;
    void runLiveResearch(report.query, report.depth);
  };

  if (!report && !isResearching) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <p className="text-zinc-300">No active research report selected.</p>
          <Link href="/dashboard" className="mt-4 inline-block">
            <Button>Go to Dashboard</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Export Error Banner */}
        {exportError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200 no-print"
          >
            <span>{exportError}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setExportError(null)}
            >
              Dismiss
            </Button>
          </div>
        )}

        {/* Error Banner */}
        {researchError && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between no-print"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-red-100">Research request failed</p>
                <p className="mt-0.5 text-xs text-red-300">{researchError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={clearResearchError}>
                Dismiss
              </Button>
              <Link href="/settings">
                <Button variant="outline" size="sm">
                  Check Settings
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Header & Actions */}
        <div className="flex flex-col gap-4 border-b border-[#1f2230] pb-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              {report && (
                <Badge className="capitalize">{report.depth} Research</Badge>
              )}
              {isResearching ? (
                <Badge>Live Research Running</Badge>
              ) : (
                <Badge variant="success">Live You.com Research</Badge>
              )}
              {report && !isResearching && (
                <span className="text-xs text-zinc-400">
                  {formatRelativeDate(report.createdAt)}
                </span>
              )}
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {isResearching && pendingQuery
                ? pendingQuery
                : report?.title || report?.query}
            </h1>
            {report && !isResearching && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                  {uniqueDomainCount} unique domain(s)
                </span>
                <span>{report.sources.length} total source(s)</span>
                <span>{citedPositions.length} cited in synthesis</span>
              </div>
            )}
          </div>

          {report && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => toggleSaveReport(report.id)}
                disabled={isResearching}
              >
                <Bookmark
                  className={
                    isSaved ? "h-4 w-4 fill-purple-400 text-purple-400" : "h-4 w-4"
                  }
                  aria-hidden="true"
                />
                {isSaved ? "Saved" : "Save"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyReport}
                disabled={isResearching}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadMarkdown}
                disabled={isResearching}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Export .md
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportPdf}
                disabled={isResearching || isExportingPdf}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {isExportingPdf ? "Exporting..." : "Export PDF"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRegenerate}
                disabled={isResearching}
              >
                <RefreshCw
                  className={isResearching ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                  aria-hidden="true"
                />
                Regenerate
              </Button>
            </div>
          )}
        </div>

        {/* Pipeline Stages */}
        <div className="no-print">
          <ResearchStages
            activeStageIndex={researchStageIndex}
            isRunning={isResearching}
          />
        </div>

        {/* Main Workspace Grid */}
        {isResearching ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-4">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
            <Skeleton className="h-96 w-full" />
          </div>
        ) : report ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
            <div className="space-y-6 min-w-0">
              <EvidenceIntelligence
                report={report}
                onCitationClick={handleCitationClick}
              />

              <ReportViewer
                sections={report.sections}
                sources={report.sources}
                onCitationClick={handleCitationClick}
                onUpdateSection={(sectionKey, content) =>
                  updateReportSection(report.id, sectionKey, content)
                }
                onRegenerateSection={(sectionKey, sectionTitle) =>
                  regenerateReportSection(report.id, sectionKey, sectionTitle)
                }
              />

              <FollowUpAssistant
                report={report}
                onAskFollowUp={(question, mode) =>
                  askFollowUpQuestion(report.id, question, mode)
                }
              />
            </div>

            <div className="lg:sticky lg:top-6 no-print">
              <SourceExplorer
                sources={report.sources}
                citedPositions={citedPositions}
                highlightedPosition={highlightedSource}
                onSelectSource={setHighlightedSource}
              />
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
