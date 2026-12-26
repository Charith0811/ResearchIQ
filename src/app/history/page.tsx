"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  Check,
  Clock,
  Layers,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useResearch } from "@/context/research-context";
import { cn, formatRelativeDate } from "@/lib/utils";

type DateRangeFilter = "all" | "today" | "7d" | "30d";
type CollectionFilter = "all" | "saved" | "favorites";

function matchesDateFilter(isoDate: string, range: DateRangeFilter): boolean {
  if (range === "all") return true;
  const created = new Date(isoDate).getTime();
  if (Number.isNaN(created)) return true;

  const now = Date.now();
  const diffDays = (now - created) / (1000 * 60 * 60 * 24);

  if (range === "today") return diffDays <= 1;
  if (range === "7d") return diffDays <= 7;
  if (range === "30d") return diffDays <= 30;
  return true;
}

export default function HistoryPage() {
  const router = useRouter();
  const {
    history,
    historyLoading,
    historyError,
    setActiveReportId,
    toggleSaveReport,
    toggleFavoriteReport,
    renameReport,
    deleteReport,
  } = useResearch();

  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");
  const [collection, setCollection] = useState<CollectionFilter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      const displayTitle = (item.title || item.query).toLowerCase();
      const matchesText =
        !q || displayTitle.includes(q) || item.query.toLowerCase().includes(q);
      const matchesDate = matchesDateFilter(item.createdAt, dateRange);
      const matchesCollection =
        collection === "all" ||
        (collection === "saved" && item.isSaved) ||
        (collection === "favorites" && Boolean(item.isFavorite));
      return matchesText && matchesDate && matchesCollection;
    });
  }, [history, searchQuery, dateRange, collection]);

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setDraftTitle(currentTitle);
  };

  const commitRename = (id: string) => {
    if (draftTitle.trim()) {
      renameReport(id, draftTitle);
    }
    setEditingId(null);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Research History
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Search, filter by date, rename, favorite, or reopen previous research.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500"
              aria-hidden="true"
            />
            <label htmlFor="history-search" className="sr-only">
              Filter research history
            </label>
            <input
              id="history-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports..."
              className="w-full rounded-lg border border-[#252838] bg-[#0f1017] pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Collection filter">
            {(
              [
                { value: "all", label: "All" },
                { value: "saved", label: "Saved" },
                { value: "favorites", label: "Favorites" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCollection(opt.value)}
                aria-pressed={collection === opt.value}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  collection === opt.value
                    ? "border-purple-500 bg-purple-500/15 text-white"
                    : "border-[#252838] bg-[#0f1017] text-zinc-400 hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date range filter">
            {(
              [
                { value: "all", label: "All Time" },
                { value: "today", label: "Today" },
                { value: "7d", label: "7 Days" },
                { value: "30d", label: "30 Days" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDateRange(opt.value)}
                aria-pressed={dateRange === opt.value}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  dateRange === opt.value
                    ? "border-purple-500 bg-purple-500/15 text-white"
                    : "border-[#252838] bg-[#0f1017] text-zinc-400 hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error State */}
        {historyError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{historyError}</span>
          </div>
        )}

        {/* Loading / Empty / List */}
        {historyLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : filtered.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-zinc-400">
              No matching research history found.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const displayTitle = item.title || item.query;
              const isEditing = editingId === item.id;

              return (
                <Card
                  key={item.id}
                  className="border-[#222536] bg-[#0f1017] hover:border-purple-500/40 transition-colors"
                >
                  <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            aria-label="Rename report"
                            className="flex-1 min-w-[200px] rounded-lg border border-purple-500 bg-[#090a0f] px-3 py-1.5 text-sm text-white focus:outline-none"
                          />
                          <Button
                            size="sm"
                            onClick={() => commitRename(item.id)}
                            aria-label="Save title"
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel rename"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveReportId(item.id);
                            router.push("/workspace");
                          }}
                          className="text-left space-y-1 w-full cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-white">
                              {displayTitle}
                            </span>
                          </div>
                          {item.title && item.title !== item.query && (
                            <p className="text-xs text-zinc-400 line-clamp-1">
                              Query: {item.query}
                            </p>
                          )}
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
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
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => startRename(item.id, displayTitle)}
                        aria-label="Rename report"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => toggleFavoriteReport(item.id)}
                        aria-label={
                          item.isFavorite ? "Remove from favorites" : "Add to favorites"
                        }
                      >
                        <Star
                          className={
                            item.isFavorite
                              ? "h-4 w-4 fill-amber-400 text-amber-400"
                              : "h-4 w-4"
                          }
                        />
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => toggleSaveReport(item.id)}
                        aria-label={item.isSaved ? "Unsave report" : "Save report"}
                      >
                        <Bookmark
                          className={
                            item.isSaved
                              ? "h-4 w-4 fill-purple-400 text-purple-400"
                              : "h-4 w-4"
                          }
                        />
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteReport(item.id)}
                        aria-label="Delete report"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
