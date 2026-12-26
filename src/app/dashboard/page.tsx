"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  FileSearch,
  Layers,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useResearch } from "@/context/research-context";
import { SUGGESTED_TOPICS } from "@/data/sample-research";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { ResearchDepth } from "@/types/research";

const DEPTH_OPTIONS: {
  value: ResearchDepth;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "quick",
    label: "Quick",
    description: "Fast overview with key sources",
    icon: Zap,
  },
  {
    value: "standard",
    label: "Standard",
    description: "Balanced synthesis & comparisons",
    icon: Search,
  },
  {
    value: "deep",
    label: "Deep",
    description: "Exhaustive multi-step investigation",
    icon: Layers,
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const {
    history,
    settings,
    setActiveReportId,
    runLiveResearch,
    isResearching,
  } = useResearch();

  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState<ResearchDepth>(settings.defaultDepth);
  const [error, setError] = useState<string | null>(null);

  const savedCount = history.filter((item) => item.isSaved).length;
  const totalSources = history.reduce((acc, item) => acc + item.sourceCount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 5) {
      setError("Please enter a research question of at least 5 characters.");
      return;
    }
    setError(null);
    void runLiveResearch(trimmed, depth);
    router.push("/workspace");
  };

  const handleOpenReport = (id: string) => {
    setActiveReportId(id);
    router.push("/workspace");
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Research Dashboard
              </h1>
            </div>
            <p className="mt-1 text-sm text-zinc-400">
              Launch a new investigation, choose research depth, or revisit recent findings.
            </p>
          </div>
          <Link href="/workspace">
            <Button variant="secondary" size="sm">
              Open Active Workspace
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        {/* Research Statistics */}
        <section aria-label="Research statistics" className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <FileSearch className="h-4 w-4 text-purple-400" aria-hidden="true" />
                Total Investigations
              </CardDescription>
              <CardTitle className="text-2xl font-semibold text-white">
                {history.length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-purple-400" aria-hidden="true" />
                Saved Reports
              </CardDescription>
              <CardTitle className="text-2xl font-semibold text-white">
                {savedCount}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-purple-400" aria-hidden="true" />
                Sources Indexed
              </CardDescription>
              <CardTitle className="text-2xl font-semibold text-white">
                {totalSources}
              </CardTitle>
            </CardHeader>
          </Card>
        </section>

        {/* Main Research Input */}
        <Card className="border-purple-500/25 bg-[#0f1017]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-purple-400" aria-hidden="true" />
              New Research Investigation
            </CardTitle>
            <CardDescription>
              Ask a complex question requiring multi-source synthesis and citation verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="research-query" className="sr-only">
                  Research question
                </label>
                <textarea
                  id="research-query"
                  rows={4}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., How do custom ASICs compare to GPUs for large-scale LLM inference cost and latency in 2026?"
                  className="w-full rounded-xl border border-[#252838] bg-[#090a0f] px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-colors"
                />
                {error && (
                  <p role="alert" className="mt-2 text-xs text-red-400">
                    {error}
                  </p>
                )}
              </div>

              {/* Depth Selector */}
              <div>
                <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Research Depth
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  {DEPTH_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = depth === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setDepth(option.value)}
                        aria-pressed={selected}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                          selected
                            ? "border-purple-500 bg-purple-500/15 text-white"
                            : "border-[#252838] bg-[#0b0c12] text-zinc-300 hover:border-purple-500/40"
                        )}
                      >
                        <Icon
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            selected ? "text-purple-300" : "text-zinc-400"
                          )}
                        />
                        <div>
                          <div className="text-sm font-medium">{option.label}</div>
                          <div className="text-xs text-zinc-400">
                            {option.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-zinc-500">
                  Powered by You.com Research API via secure server-side execution.
                </p>
                <Button type="submit" size="lg" disabled={isResearching}>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {isResearching ? "Researching..." : "Run Research"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Suggested Topics & Recent History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Suggested Research Topics</CardTitle>
              <CardDescription>
                Click any topic to load it into the research prompt.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {SUGGESTED_TOPICS.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  Enter any research question above to start a live investigation.
                </p>
              ) : (
                SUGGESTED_TOPICS.map((topic) => (
                  <button
                    key={topic.title}
                    type="button"
                    onClick={() => {
                      setQuery(topic.query);
                      setDepth(topic.depth);
                      setError(null);
                    }}
                    className="w-full rounded-xl border border-[#252838] bg-[#0b0c12] p-3.5 text-left transition-colors hover:border-purple-500/40 hover:bg-[#131520] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-100">
                        {topic.title}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {topic.depth}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {topic.query}
                    </p>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Research History</CardTitle>
                <CardDescription>
                  Reopen previous investigations and source reports.
                </CardDescription>
              </div>
              <Link href="/history">
                <Button variant="ghost" size="sm">
                  View all
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  No research sessions yet. Start your first investigation above.
                </p>
              ) : (
                history.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenReport(item.id)}
                    className="w-full rounded-xl border border-[#252838] bg-[#0b0c12] p-3.5 text-left transition-colors hover:border-purple-500/40 hover:bg-[#131520] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-zinc-100 line-clamp-2">
                        {item.title || item.query}
                      </p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1 capitalize">
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.depth}
                      </span>
                      <span>{item.sourceCount} sources</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatRelativeDate(item.createdAt)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
