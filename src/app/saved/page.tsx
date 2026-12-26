"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useResearch } from "@/context/research-context";
import { formatRelativeDate } from "@/lib/utils";

export default function SavedReportsPage() {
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const saved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (!item.isSaved && !item.isFavorite) return false;
      if (!q) return true;
      const title = (item.title || item.query).toLowerCase();
      return title.includes(q) || item.query.toLowerCase().includes(q);
    });
  }, [history, searchQuery]);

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
              Saved &amp; Favorite Reports
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Bookmarked and favorited research reports with preserved citations and source lists.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500"
              aria-hidden="true"
            />
            <label htmlFor="saved-search" className="sr-only">
              Search saved reports
            </label>
            <input
              id="saved-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved reports..."
              className="w-full rounded-lg border border-[#252838] bg-[#0f1017] pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none"
            />
          </div>
        </div>

        {historyError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{historyError}</span>
          </div>
        )}

        {historyLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : saved.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <Bookmark
              className="mx-auto h-8 w-8 text-zinc-500"
              aria-hidden="true"
            />
            <p className="text-sm text-zinc-400">
              No saved or favorited reports match your filter.
            </p>
            <Link href="/dashboard" className="inline-block">
              <Button size="sm">Start New Research</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {saved.map((item) => {
              const displayTitle = item.title || item.query;
              const isEditing = editingId === item.id;

              return (
                <Card
                  key={item.id}
                  className="border-[#222536] bg-[#0f1017] hover:border-purple-500/40 transition-colors"
                >
                  <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge className="capitalize">{item.depth}</Badge>
                        <div className="flex items-center gap-1.5">
                          {item.isFavorite && (
                            <Badge variant="warning">Favorite</Badge>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            aria-label="Rename saved report"
                            className="flex-1 rounded-lg border border-purple-500 bg-[#090a0f] px-3 py-1.5 text-sm text-white focus:outline-none"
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
                        <h2 className="text-base font-medium text-white leading-snug">
                          {displayTitle}
                        </h2>
                      )}

                      <div className="flex items-center gap-4 text-xs text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.sourceCount} sources
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatRelativeDate(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1f2230]">
                      <Button
                        size="sm"
                        onClick={() => {
                          setActiveReportId(item.id);
                          router.push("/workspace");
                        }}
                      >
                        Open Report
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startRename(item.id, displayTitle)}
                          aria-label="Rename report"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleFavoriteReport(item.id)}
                          aria-label="Toggle favorite"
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
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleSaveReport(item.id)}
                          aria-label="Toggle saved"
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
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteReport(item.id)}
                          aria-label="Delete report"
                        >
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </div>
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
