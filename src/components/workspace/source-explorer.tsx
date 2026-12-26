"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Globe, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ResearchSource } from "@/types/research";

interface SourceExplorerProps {
  sources: ResearchSource[];
  citedPositions: number[];
  highlightedPosition: number | null;
  onSelectSource?: (position: number) => void;
}

export function SourceExplorer({
  sources,
  citedPositions,
  highlightedPosition,
  onSelectSource,
}: SourceExplorerProps) {
  const [filter, setFilter] = useState("");
  const citedSet = useMemo(() => new Set(citedPositions), [citedPositions]);

  const filteredSources = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return sources;
    return sources.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        (s.excerpt && s.excerpt.toLowerCase().includes(q))
    );
  }, [sources, filter]);

  const uniqueDomains = useMemo(
    () => new Set(sources.map((s) => s.domain)).size,
    [sources]
  );

  return (
    <aside aria-label="Source Explorer" className="space-y-3">
      <Card className="border-[#252838] bg-[#0f1017]">
        <CardHeader className="pb-3 border-b border-[#1f2230] space-y-2.5">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">E. Evidence Explorer</CardTitle>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary">{sources.length} sources</Badge>
              <Badge variant="outline">{uniqueDomains} domains</Badge>
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            Click any inline citation in the report to jump to its verified source.
          </p>
          {sources.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500"
                aria-hidden="true"
              />
              <label htmlFor="source-filter" className="sr-only">
                Filter sources
              </label>
              <input
                id="source-filter"
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by title or domain..."
                className="w-full rounded-lg border border-[#252838] bg-[#090a0f] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none"
              />
            </div>
          )}
        </CardHeader>
        <CardContent className="pt-4 space-y-3 max-h-[70vh] overflow-y-auto">
          {filteredSources.length === 0 ? (
            <p className="text-sm text-zinc-400">
              {sources.length === 0
                ? "No sources returned for this investigation."
                : "No sources match your filter."}
            </p>
          ) : (
            filteredSources.map((source) => {
              const isHighlighted = highlightedPosition === source.position;
              const isCited = citedSet.has(source.position);
              return (
                <div
                  key={source.id}
                  id={`source-${source.position}`}
                  onClick={() => onSelectSource?.(source.position)}
                  className={cn(
                    "rounded-xl border p-3.5 transition-all",
                    isHighlighted
                      ? "border-purple-500 bg-purple-500/10 ring-1 ring-purple-500/40"
                      : "border-[#222536] bg-[#0b0c12] hover:border-purple-500/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-purple-500/20 text-xs font-semibold text-purple-200 border border-purple-500/30">
                        {source.position}
                      </span>
                      <span className="inline-flex items-center gap-1 truncate text-xs text-zinc-400">
                        <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {source.domain}
                      </span>
                    </div>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 shrink-0 rounded-md px-2 py-1 text-xs font-medium text-purple-300 hover:bg-purple-500/15 hover:text-purple-200 transition-colors"
                      aria-label={`Open ${source.title} in a new tab`}
                    >
                      Open
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>

                  <h4 className="mt-2 text-sm font-medium text-zinc-100 leading-snug">
                    {source.title}
                  </h4>

                  {source.excerpt && (
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {source.excerpt}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                    <span className="truncate">{source.url}</span>
                    {isCited && (
                      <Badge variant="default" className="shrink-0 text-[10px] py-0">
                        Cited
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
