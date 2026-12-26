"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  GitCompare,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquarePlus,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  FollowUpMessage,
  FollowUpMode,
  ResearchReport,
  ResearchSource,
} from "@/types/research";

interface FollowUpAssistantProps {
  report: ResearchReport;
  onAskFollowUp: (question: string, mode: FollowUpMode) => Promise<void>;
}

const MODE_OPTIONS: {
  value: FollowUpMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "clarify", label: "Clarify", icon: HelpCircle },
  { value: "compare", label: "Compare", icon: GitCompare },
  { value: "deepen", label: "Deeper Analysis", icon: Layers },
];

function renderAssistantContent(
  content: string,
  sources: ResearchSource[],
  messageId: string
) {
  const validPos = new Set(sources.map((s) => s.position));
  const tokenRegex = /(\[\[[\d,\s]+\]\]|\[\d+\]|\*\*[^*]+\*\*)/g;
  const parts = content.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    const doubleCit = part.match(/^\[\[([\d,\s]+)\]\]$/);
    if (doubleCit) {
      const nums = doubleCit[1]
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      return (
        <React.Fragment key={`${messageId}-${idx}`}>
          {nums.map((n, i) =>
            validPos.has(n) ? (
              <a
                key={`${messageId}-${idx}-${i}`}
                href={`#${messageId}-src-${n}`}
                className="mx-0.5 inline-flex items-center rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 hover:bg-purple-500/35"
              >
                [{n}]
              </a>
            ) : (
              <span key={`${messageId}-${idx}-${i}`} className="text-zinc-400">
                [{n}]
              </span>
            )
          )}
        </React.Fragment>
      );
    }

    const singleCit = part.match(/^\[(\d+)\]$/);
    if (singleCit) {
      const n = Number(singleCit[1]);
      return validPos.has(n) ? (
        <a
          key={`${messageId}-${idx}`}
          href={`#${messageId}-src-${n}`}
          className="mx-0.5 inline-flex items-center rounded bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-200 border border-purple-500/30 hover:bg-purple-500/35"
        >
          [{n}]
        </a>
      ) : (
        <span key={`${messageId}-${idx}`} className="text-zinc-400">
          [{n}]
        </span>
      );
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${messageId}-${idx}`} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    return <React.Fragment key={`${messageId}-${idx}`}>{part}</React.Fragment>;
  });
}

export function FollowUpAssistant({
  report,
  onAskFollowUp,
}: FollowUpAssistantProps) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<FollowUpMode>("deepen");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const thread: FollowUpMessage[] = report.followUpThread ?? [];

  const submitQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (trimmed.length < 3 || isLoading) return;

    setError(null);
    setIsLoading(true);
    setInput("");

    try {
      await onAskFollowUp(trimmed, mode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete follow-up research."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-[#252838] bg-[#0f1017] no-print">
      <CardHeader className="pb-3 border-b border-[#1f2230] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquarePlus
              className="h-4 w-4 text-purple-400"
              aria-hidden="true"
            />
            AI Follow-Up Research Assistant
          </CardTitle>
          <Badge variant="outline">
            Previous Session: {report.sources.length} source(s)
          </Badge>
        </div>
        <p className="text-xs text-zinc-400">
          Ask for clarification, cross-source comparisons, or deeper analysis. Fresh You.com sources are labeled separately from your original session evidence.
        </p>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Suggested Follow-Up Prompts */}
        {report.followUpQuestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {report.followUpQuestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => void submitQuestion(q)}
                className="rounded-lg border border-[#252838] bg-[#0b0c12] px-3 py-2 text-left text-xs text-zinc-300 hover:border-purple-500/40 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Conversation Thread */}
        {thread.length === 0 && !isLoading ? (
          <div className="rounded-xl border border-dashed border-[#252838] bg-[#0b0c12] p-4 text-center text-xs text-zinc-400">
            No follow-up questions yet. Choose a research mode below and ask a question grounded in this session.
          </div>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {thread.map((msg) =>
              msg.role === "user" ? (
                <div
                  key={msg.id}
                  className="ml-auto max-w-[85%] rounded-xl border border-purple-500/35 bg-purple-500/15 p-3 text-sm text-zinc-100"
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-purple-200 uppercase tracking-wider">
                    <span>Follow-Up ({msg.mode ?? "deepen"})</span>
                  </div>
                  <p>{msg.content}</p>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="rounded-xl border border-[#222536] bg-[#0b0c12] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="success">
                      Newly Retrieved Evidence (You.com)
                    </Badge>
                    <span className="text-[11px] text-zinc-400">
                      {(msg.newSources ?? []).length} new source(s)
                    </span>
                  </div>

                  <div className="whitespace-pre-line text-sm leading-relaxed text-zinc-200">
                    {renderAssistantContent(
                      msg.content,
                      msg.newSources ?? [],
                      msg.id
                    )}
                  </div>

                  {msg.newSources && msg.newSources.length > 0 && (
                    <div className="border-t border-[#1f2230] pt-3 space-y-2">
                      <div className="text-xs font-semibold text-zinc-300">
                        Newly Retrieved Sources
                      </div>
                      <ul className="space-y-1.5">
                        {msg.newSources.map((src) => (
                          <li
                            key={src.id}
                            id={`${msg.id}-src-${src.position}`}
                            className="flex items-start justify-between gap-2 rounded-lg border border-[#222536] bg-[#0f1017] px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-purple-300 mr-1.5">
                                [{src.position}]
                              </span>
                              <span className="text-zinc-200">{src.title}</span>
                              <span className="text-zinc-500 ml-1.5">
                                ({src.domain})
                              </span>
                            </div>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-purple-300 hover:underline shrink-0"
                            >
                              Open
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            )}

            {isLoading && (
              <div className="rounded-xl border border-[#222536] bg-[#0b0c12] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs text-purple-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Querying You.com Research API with session context...
                </div>
                <Skeleton className="h-14 w-full" />
              </div>
            )}
          </div>
        )}

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-red-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mode Selector & Input */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMode(opt.value)}
                  aria-pressed={selected}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "border-purple-500 bg-purple-500/15 text-white"
                      : "border-[#252838] bg-[#0b0c12] text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(input);
            }}
            className="flex gap-2"
          >
            <label htmlFor="follow-up-assistant-input" className="sr-only">
              Ask a follow-up research question
            </label>
            <input
              id="follow-up-assistant-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for clarification, comparison, or deeper analysis..."
              className="flex-1 rounded-lg border border-[#252838] bg-[#090a0f] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isLoading || input.trim().length < 3}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {isLoading ? "Researching..." : "Ask"}
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
