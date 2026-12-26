import type { ResearchStage, UserSettings } from "@/types/research";

export const RESEARCH_STAGES: ResearchStage[] = [
  {
    id: "understanding",
    label: "Understanding the query",
    description: "Parsing research intent, scope, and depth parameters.",
  },
  {
    id: "researching",
    label: "Researching the topic",
    description: "Querying live web intelligence across relevant domains.",
  },
  {
    id: "collecting",
    label: "Collecting evidence",
    description: "Gathering source passages and verifying URLs.",
  },
  {
    id: "comparing",
    label: "Comparing sources",
    description: "Cross-referencing claims and flagging conflicting evidence.",
  },
  {
    id: "preparing",
    label: "Preparing the report",
    description: "Structuring findings, limitations, and clickable references.",
  },
];

export const SUGGESTED_TOPICS: {
  title: string;
  query: string;
  depth: "quick" | "standard" | "deep";
}[] = [];

export const DEFAULT_SETTINGS: UserSettings = {
  defaultDepth: "standard",
  autoSaveHistory: true,
  includeSourcesInExport: true,
  compactCitations: false,
};
