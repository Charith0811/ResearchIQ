"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportViewer } from "@/components/workspace/report-viewer";
import { SourceExplorer } from "@/components/workspace/source-explorer";
import { extractCitedPositions } from "@/lib/report-parser";
import { formatRelativeDate } from "@/lib/utils";
import type { ReportSection, ResearchSource } from "@/types/research";

interface SharedReportPayload {
  id: string;
  title: string;
  sections: ReportSection[];
  created_at: string;
  research_sessions?: { depth?: string } | { depth?: string }[];
  research_sources?: ResearchSource[];
}

function SharedReportContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [report, setReport] = useState<SharedReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [highlightedSource, setHighlightedSource] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/share/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          report?: SharedReportPayload;
          error?: string;
        };
        if (!res.ok || !data.report) {
          throw new Error(data.error || "Shared report not found.");
        }
        setReport(data.report);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Unable to load shared report.");
      })
      .finally(() => setLoading(false));
  }, [token]);

  const citedPositions = useMemo(() => {
    if (!report) return [];
    const text = (report.sections ?? [])
      .filter((s) => s.key !== "references")
      .map((s) => s.content)
      .join("\n");
    return extractCitedPositions(text);
  }, [report]);

  const handleCitationClick = (position: number) => {
    setHighlightedSource(position);
    document.getElementById(`source-${position}`)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  return (
    <div className="min-h-screen bg-[#07070b] text-zinc-100">
      <header className="border-b border-[#1f2230] bg-[#07070b]/90 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-400" aria-hidden="true" />
            <span className="font-semibold text-white">ResearchIQ</span>
            <Badge variant="secondary">Shared Report</Badge>
          </Link>
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Open ResearchIQ
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : error || !report ? (
          <Card className="p-8 text-center space-y-3">
            <p className="text-zinc-300">{error || "Shared report not found."}</p>
            <Link href="/dashboard" className="inline-block">
              <Button size="sm">Go to Dashboard</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2 border-b border-[#1f2230] pb-4">
              <span className="text-xs text-zinc-400">
                {formatRelativeDate(report.created_at)}
              </span>
              <h1 className="text-2xl font-semibold text-white">{report.title}</h1>
            </div>
            <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
              <ReportViewer
                sections={report.sections ?? []}
                sources={report.research_sources ?? []}
                onCitationClick={handleCitationClick}
              />
              <SourceExplorer
                sources={report.research_sources ?? []}
                citedPositions={citedPositions}
                highlightedPosition={highlightedSource}
                onSelectSource={setHighlightedSource}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function SharedReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07070b] p-8 text-zinc-400">
          Loading shared report...
        </div>
      }
    >
      <SharedReportContent />
    </Suspense>
  );
}
