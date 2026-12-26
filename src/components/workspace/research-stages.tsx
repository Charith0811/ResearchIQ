"use client";

import React from "react";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { RESEARCH_STAGES } from "@/data/sample-research";
import { cn } from "@/lib/utils";
import type { ResearchStageId } from "@/types/research";

interface ResearchStagesProps {
  activeStageIndex: number;
  isRunning: boolean;
}

export function ResearchStages({
  activeStageIndex,
  isRunning,
}: ResearchStagesProps) {
  return (
    <div
      className="rounded-xl border border-[#252838] bg-[#0f1017] p-4"
      aria-label="Research process stages"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Research Pipeline
        </span>
        <span className="text-xs text-purple-300">
          {isRunning
            ? `Stage ${Math.min(activeStageIndex + 1, RESEARCH_STAGES.length)} of ${RESEARCH_STAGES.length}`
            : "Completed"}
        </span>
      </div>
      <ol className="grid gap-2 sm:grid-cols-5">
        {RESEARCH_STAGES.map((stage, idx) => {
          const isDone = !isRunning || idx < activeStageIndex;
          const isCurrent = isRunning && idx === activeStageIndex;

          return (
            <li
              key={stage.id as ResearchStageId}
              className={cn(
                "flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors",
                isCurrent
                  ? "border-purple-500/60 bg-purple-500/10"
                  : isDone
                    ? "border-emerald-500/25 bg-emerald-500/5"
                    : "border-[#1f2230] bg-[#0b0c12] opacity-60"
              )}
            >
              <span className="mt-0.5 shrink-0">
                {isDone ? (
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : isCurrent ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-purple-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="h-4 w-4 text-zinc-600" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-100 leading-snug">
                  {stage.label}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400 leading-snug hidden xl:block">
                  {stage.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
