"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { DEFAULT_SETTINGS } from "@/data/sample-research";
import { analyzeResearchEvidence } from "@/lib/evidence-engine";
import { buildReportFromYouResponse } from "@/lib/report-parser";
import { createClient } from "@/lib/supabase/client";
import { extractDomain } from "@/lib/utils";
import type { YouApiSource } from "@/lib/you-research";
import type {
  FollowUpMessage,
  FollowUpMode,
  ReportSectionKey,
  ResearchDepth,
  ResearchHistoryItem,
  ResearchReport,
  ResearchSource,
  UserSettings,
} from "@/types/research";

const STORAGE_REPORTS_PREFIX = "researchiq_reports_v2_";
const STORAGE_HISTORY_PREFIX = "researchiq_history_v2_";
const STORAGE_SETTINGS_KEY = "researchiq_settings_v1";

interface ResearchContextValue {
  reports: Record<string, ResearchReport>;
  history: ResearchHistoryItem[];
  activeReportId: string;
  setActiveReportId: (id: string) => void;
  settings: UserSettings;
  updateSettings: (partial: Partial<UserSettings>) => void;
  toggleSaveReport: (id: string) => void;
  toggleFavoriteReport: (id: string) => void;
  renameReport: (id: string, newTitle: string) => void;
  deleteReport: (id: string) => void;
  historyLoading: boolean;
  historyError: string | null;
  isResearching: boolean;
  researchStageIndex: number;
  researchError: string | null;
  pendingQuery: string | null;
  clearResearchError: () => void;
  runLiveResearch: (query: string, depth: ResearchDepth) => Promise<string | null>;
  updateReportSection: (
    reportId: string,
    sectionKey: ReportSectionKey,
    content: string
  ) => void;
  regenerateReportSection: (
    reportId: string,
    sectionKey: ReportSectionKey,
    sectionTitle: string
  ) => Promise<void>;
  askFollowUpQuestion: (
    reportId: string,
    question: string,
    mode: FollowUpMode
  ) => Promise<void>;
}

const ResearchContext = createContext<ResearchContextValue | undefined>(undefined);

export function ResearchProvider({ children }: { children: React.ReactNode }) {
  const [reports, setReports] = useState<Record<string, ResearchReport>>({});
  const [history, setHistory] = useState<ResearchHistoryItem[]>([]);
  const [activeReportId, setActiveReportId] = useState<string>("");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [userId, setUserId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [isResearching, setIsResearching] = useState(false);
  const [researchStageIndex, setResearchStageIndex] = useState(4);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);

  // Hydrate user-scoped localStorage and/or Supabase on mount & auth changes
  useEffect(() => {
    let cancelled = false;

    const loadUserWorkspace = async (uid: string | null) => {
      if (cancelled) return;
      setUserId(uid);

      // Remove legacy global keys so previous users' data never leaks to new accounts
      try {
        localStorage.removeItem("researchiq_reports_v1");
        localStorage.removeItem("researchiq_history_v1");
        const savedSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        if (savedSettings) {
          setSettings(JSON.parse(savedSettings) as UserSettings);
        }
      } catch {
        // Ignore storage errors
      }

      if (!uid) {
        setReports({});
        setHistory([]);
        setActiveReportId("");
        setHistoryLoading(false);
        return;
      }

      setHistoryLoading(true);
      setHistoryError(null);

      const localReports: Record<string, ResearchReport> = {};
      let localHistory: ResearchHistoryItem[] = [];

      try {
        const savedReports = localStorage.getItem(`${STORAGE_REPORTS_PREFIX}${uid}`);
        const savedHistory = localStorage.getItem(`${STORAGE_HISTORY_PREFIX}${uid}`);
        if (savedReports && savedHistory) {
          const parsedReports = JSON.parse(savedReports) as Record<
            string,
            ResearchReport
          >;
          const parsedHistory = (
            JSON.parse(savedHistory) as ResearchHistoryItem[]
          ).filter((item) => !item.id.startsWith("sample-") && !item.isSampleData);

          for (const [k, v] of Object.entries(parsedReports)) {
            if (!k.startsWith("sample-") && !v.isSampleData) {
              localReports[k] = v;
            }
          }
          localHistory = parsedHistory;
        }
      } catch {
        // Ignore storage parse errors
      }

      if (!cancelled) {
        setReports(localReports);
        setHistory(localHistory);
        setActiveReportId(localHistory[0]?.id ?? "");
      }

      try {
        const res = await fetch("/api/reports");
        if (res.status === 401) {
          if (!cancelled) {
            setReports({});
            setHistory([]);
            setActiveReportId("");
          }
          return;
        }
        if (!res.ok) throw new Error("Unable to load saved research history.");
        const data = (await res.json()) as {
          configured?: boolean;
          reports?: ResearchReport[];
          history?: ResearchHistoryItem[];
        };

        if (cancelled || !data?.configured) return;

        if (data.reports && data.history && data.history.length > 0) {
          const reportMap: Record<string, ResearchReport> = {};
          for (const rep of data.reports) {
            reportMap[rep.id] = rep;
          }
          setReports(reportMap);
          setHistory(data.history);
          setActiveReportId(data.history[0].id);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setHistoryError(
            err instanceof Error ? err.message : "Failed to load research history."
          );
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    };

    try {
      const supabase = createClient();
      void supabase.auth.getUser().then(({ data }) => {
        void loadUserWorkspace(data.user?.id ?? null);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        void loadUserWorkspace(session?.user?.id ?? null);
      });

      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    } catch {
      void loadUserWorkspace(null);
      return () => {
        cancelled = true;
      };
    }
  }, []);

  const persistLocal = useCallback(
    (nextReports: Record<string, ResearchReport>, nextHistory: ResearchHistoryItem[]) => {
      if (!userId) return;
      try {
        localStorage.setItem(
          `${STORAGE_REPORTS_PREFIX}${userId}`,
          JSON.stringify(nextReports)
        );
        localStorage.setItem(
          `${STORAGE_HISTORY_PREFIX}${userId}`,
          JSON.stringify(nextHistory)
        );
      } catch {
        // Ignore quota errors
      }
    },
    [userId]
  );

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleSaveReport = useCallback(
    (id: string) => {
      let nextSaved = false;
      setHistory((prev) => {
        const next = prev.map((item) => {
          if (item.id === id) {
            nextSaved = !item.isSaved;
            return { ...item, isSaved: nextSaved };
          }
          return item;
        });
        persistLocal(reports, next);
        return next;
      });

      if (!id.startsWith("sample-")) {
        void fetch(`/api/reports/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isSaved: nextSaved }),
        }).catch(() => {});
      }
    },
    [persistLocal, reports]
  );

  const toggleFavoriteReport = useCallback(
    (id: string) => {
      let nextFavorite = false;
      setHistory((prev) => {
        const next = prev.map((item) => {
          if (item.id === id) {
            nextFavorite = !item.isFavorite;
            return { ...item, isFavorite: nextFavorite };
          }
          return item;
        });
        persistLocal(reports, next);
        return next;
      });

      if (!id.startsWith("sample-")) {
        void fetch(`/api/reports/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isFavorite: nextFavorite }),
        }).catch(() => {});
      }
    },
    [persistLocal, reports]
  );

  const renameReport = useCallback(
    (id: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;

      const nextHistory = history.map((item) =>
        item.id === id ? { ...item, title: trimmed } : item
      );
      const target = reports[id];
      const nextReports = target
        ? { ...reports, [id]: { ...target, title: trimmed } }
        : reports;

      setHistory(nextHistory);
      setReports(nextReports);
      persistLocal(nextReports, nextHistory);

      if (!id.startsWith("sample-")) {
        void fetch(`/api/reports/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmed }),
        }).catch(() => {});
      }
    },
    [history, persistLocal, reports]
  );

  const deleteReport = useCallback(
    (id: string) => {
      const nextHistory = history.filter((item) => item.id !== id);
      const nextReports = { ...reports };
      delete nextReports[id];

      setHistory(nextHistory);
      setReports(nextReports);
      persistLocal(nextReports, nextHistory);

      if (!id.startsWith("sample-")) {
        void fetch(`/api/reports/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }).catch(() => {});
      }
    },
    [history, persistLocal, reports]
  );

  const clearResearchError = useCallback(() => {
    setResearchError(null);
  }, []);

  const runLiveResearch = useCallback(
    async (query: string, depth: ResearchDepth): Promise<string | null> => {
      const trimmed = query.trim();
      setIsResearching(true);
      setResearchError(null);
      setPendingQuery(trimmed);
      setResearchStageIndex(0);

      try {
        setResearchStageIndex(1);
        const response = await fetch("/api/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed, depth }),
        });

        const data = (await response.json()) as {
          error?: string;
          query?: string;
          depth?: ResearchDepth;
          output?: {
            content?: string;
            sources?: YouApiSource[];
          };
        };

        if (!response.ok) {
          throw new Error(
            data.error || `Research request failed with status ${response.status}.`
          );
        }

        setResearchStageIndex(2);
        const rawContent = data.output?.content ?? "";
        const rawSources = Array.isArray(data.output?.sources)
          ? data.output.sources
          : [];

        setResearchStageIndex(3);
        let id = `live-${Date.now()}`;
        const report = buildReportFromYouResponse({
          id,
          query: trimmed,
          depth,
          content: rawContent,
          rawSources,
        });

        // Attempt Supabase persistence if configured
        try {
          const saveRes = await fetch("/api/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ report }),
          });
          if (saveRes.ok) {
            const saved = (await saveRes.json()) as {
              persisted?: boolean;
              id?: string;
            };
            if (saved.persisted && saved.id) {
              id = saved.id;
              report.id = saved.id;
            }
          }
        } catch {
          // Non-fatal: continue with local report
        }

        setResearchStageIndex(4);
        const nextReports = { ...reports, [id]: report };
        const nextHistory = settings.autoSaveHistory
          ? [
              {
                id,
                query: trimmed,
                depth,
                createdAt: report.createdAt,
                sourceCount: report.sources.length,
                status: "completed" as const,
                isSaved: false,
                isSampleData: false,
              },
              ...history,
            ]
          : history;

        setReports(nextReports);
        setHistory(nextHistory);
        persistLocal(nextReports, nextHistory);
        setActiveReportId(id);
        return id;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while running research.";
        setResearchError(message);
        return null;
      } finally {
        setIsResearching(false);
        setPendingQuery(null);
      }
    },
    [history, persistLocal, reports, settings.autoSaveHistory]
  );

  const updateReportSection = useCallback(
    (reportId: string, sectionKey: ReportSectionKey, content: string) => {
      const target = reports[reportId];
      if (!target) return;

      const updatedSections = target.sections.map((sec) =>
        sec.key === sectionKey ? { ...sec, content } : sec
      );
      const combinedText = updatedSections
        .filter((s) => s.key !== "references")
        .map((s) => s.content)
        .join("\n\n");

      const updatedReport: ResearchReport = {
        ...target,
        sections: updatedSections,
        intelligence: analyzeResearchEvidence(combinedText, target.sources),
      };

      const nextReports = { ...reports, [reportId]: updatedReport };
      setReports(nextReports);
      persistLocal(nextReports, history);
    },
    [history, persistLocal, reports]
  );

  const regenerateReportSection = useCallback(
    async (
      reportId: string,
      sectionKey: ReportSectionKey,
      sectionTitle: string
    ) => {
      const target = reports[reportId];
      if (!target) return;
      setResearchError(null);

      const response = await fetch("/api/research/section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: target.query,
          sectionKey,
          sectionTitle,
          depth: target.depth === "deep" ? "standard" : "quick",
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        content?: string;
        sources?: YouApiSource[];
      };

      if (!response.ok || !data.content) {
        const message =
          data.error || `Failed to regenerate ${sectionTitle} section.`;
        setResearchError(message);
        throw new Error(message);
      }

      // Merge any new sources returned for this section without duplicating URLs
      const existingByUrl = new Map(target.sources.map((s) => [s.url, s]));
      const mergedSources: ResearchSource[] = [...target.sources];
      const positionRemap = new Map<number, number>();

      (data.sources ?? []).forEach((src, idx) => {
        const apiPos = idx + 1;
        const url = src.url?.trim();
        if (!url) return;
        const existing = existingByUrl.get(url);
        if (existing) {
          positionRemap.set(apiPos, existing.position);
        } else {
          const newPos = mergedSources.length + 1;
          positionRemap.set(apiPos, newPos);
          const domain = extractDomain(url);
          const added: ResearchSource = {
            id: `${reportId}-src-${newPos}`,
            position: newPos,
            title: src.title?.trim() || domain,
            domain,
            url,
            excerpt:
              Array.isArray(src.snippets) && src.snippets.length > 0
                ? src.snippets.filter(Boolean).join(" ").trim()
                : undefined,
          };
          existingByUrl.set(url, added);
          mergedSources.push(added);
        }
      });

      // Remap inline citations in the regenerated section to match mergedSources
      const remappedContent = data.content
        .replace(/\[\[([\d,\s]+)\]\]/g, (_m, group: string) => {
          const mapped = group
            .split(",")
            .map((n) => positionRemap.get(Number(n.trim())) ?? Number(n.trim()))
            .filter((n) => Number.isInteger(n) && n > 0);
          return mapped.map((n) => `[${n}]`).join("");
        })
        .replace(/\[(\d+)\]/g, (_m, numStr: string) => {
          const mapped = positionRemap.get(Number(numStr)) ?? Number(numStr);
          return `[${mapped}]`;
        });

      const updatedSections = target.sections.map((sec) => {
        if (sec.key === sectionKey) return { ...sec, content: remappedContent };
        if (sec.key === "references") {
          return {
            ...sec,
            content: mergedSources
              .map((s) => `[${s.position}] ${s.title} (${s.domain}) — ${s.url}`)
              .join("\n"),
          };
        }
        return sec;
      });

      const combinedText = updatedSections
        .filter((s) => s.key !== "references")
        .map((s) => s.content)
        .join("\n\n");

      const updatedReport: ResearchReport = {
        ...target,
        sources: mergedSources,
        sections: updatedSections,
        intelligence: analyzeResearchEvidence(combinedText, mergedSources),
      };

      const nextReports = { ...reports, [reportId]: updatedReport };
      setReports(nextReports);
      persistLocal(nextReports, history);
    },
    [history, persistLocal, reports]
  );

  const askFollowUpQuestion = useCallback(
    async (reportId: string, question: string, mode: FollowUpMode) => {
      const target = reports[reportId];
      const trimmed = question.trim();
      if (!target || !trimmed) return;

      const userMsg: FollowUpMessage = {
        id: `fu-u-${Date.now()}`,
        role: "user",
        mode,
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      const existingThread = target.followUpThread ?? [];
      const threadWithUser = [...existingThread, userMsg];
      const withUserReport: ResearchReport = {
        ...target,
        followUpThread: threadWithUser,
      };
      setReports((prev) => ({ ...prev, [reportId]: withUserReport }));

      const summarySection = target.sections.find(
        (s) => s.key === "executive_summary"
      );

      const response = await fetch("/api/research/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalQuery: target.query,
          question: trimmed,
          mode,
          sessionSummary: summarySection?.content ?? "",
          recentMessages: existingThread.slice(-4).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        content?: string;
        evidenceOrigin?: "newly_retrieved" | "session_context";
        newSources?: ResearchSource[];
      };

      if (!response.ok || !data.content) {
        throw new Error(
          data.error || `Follow-up request failed (${response.status}).`
        );
      }

      const assistantMsg: FollowUpMessage = {
        id: `fu-a-${Date.now()}`,
        role: "assistant",
        mode,
        content: data.content,
        createdAt: new Date().toISOString(),
        evidenceOrigin: data.evidenceOrigin ?? "newly_retrieved",
        newSources: data.newSources ?? [],
      };

      const finalReport: ResearchReport = {
        ...target,
        followUpThread: [...threadWithUser, assistantMsg],
      };

      setReports((prev) => {
        const nextReports = { ...prev, [reportId]: finalReport };
        persistLocal(nextReports, history);
        return nextReports;
      });
    },
    [history, persistLocal, reports]
  );

  return (
    <ResearchContext.Provider
      value={{
        reports,
        history,
        activeReportId,
        setActiveReportId,
        settings,
        updateSettings,
        toggleSaveReport,
        toggleFavoriteReport,
        renameReport,
        deleteReport,
        historyLoading,
        historyError,
        isResearching,
        researchStageIndex,
        researchError,
        pendingQuery,
        clearResearchError,
        runLiveResearch,
        updateReportSection,
        regenerateReportSection,
        askFollowUpQuestion,
      }}
    >
      {children}
    </ResearchContext.Provider>
  );
}

export function useResearch() {
  const ctx = useContext(ResearchContext);
  if (!ctx) {
    throw new Error("useResearch must be used within a ResearchProvider");
  }
  return ctx;
}
