export type ResearchDepth = "quick" | "standard" | "deep";

export type ResearchStageId =
  | "understanding"
  | "researching"
  | "collecting"
  | "comparing"
  | "preparing";

export interface ResearchStage {
  id: ResearchStageId;
  label: string;
  description: string;
}

export type EvidenceConfidence = "confirmed" | "conflicting" | "unverified";

export type EvidenceAssessment =
  | "Strongly supported"
  | "Partially supported"
  | "Conflicting evidence"
  | "Insufficient evidence";

export type FindingCategory =
  | "Core Findings"
  | "Quantitative & Metrics"
  | "Risks & Limitations"
  | "Outlook & Timeline";

export interface ExtractedFinding {
  id: string;
  claim: string;
  category: FindingCategory;
  supportingPositions: number[];
  contradictingPositions: number[];
  invalidCitations: number[];
  assessment: EvidenceAssessment;
}

export interface ContradictionItem {
  id: string;
  topic: string;
  claimA: string;
  claimB: string;
  sourcesA: number[];
  sourcesB: number[];
  explanation: string;
  unresolved: boolean;
}

export interface ResearchIntelligence {
  overallAssessment: EvidenceAssessment;
  findings: ExtractedFinding[];
  contradictions: ContradictionItem[];
  unsupportedClaimsCount: number;
  validatedCitationCount: number;
  invalidCitationCount: number;
}

export interface ResearchSource {
  id: string;
  position: number;
  title: string;
  domain: string;
  url: string;
  excerpt?: string;
}

export type ReportSectionKey =
  | "executive_summary"
  | "introduction"
  | "research_methodology"
  | "key_findings"
  | "detailed_analysis"
  | "source_comparison"
  | "different_perspectives"
  | "conflicting_evidence"
  | "limitations"
  | "conclusion"
  | "references";

export interface ReportSection {
  key: ReportSectionKey;
  title: string;
  content: string;
  evidenceType?: EvidenceConfidence;
}

export type FollowUpMode = "clarify" | "compare" | "deepen";

export interface FollowUpMessage {
  id: string;
  role: "user" | "assistant";
  mode?: FollowUpMode;
  content: string;
  createdAt: string;
  evidenceOrigin?: "newly_retrieved" | "session_context";
  newSources?: ResearchSource[];
}

export interface ResearchReport {
  id: string;
  title?: string;
  query: string;
  depth: ResearchDepth;
  createdAt: string;
  isSampleData?: boolean;
  sections: ReportSection[];
  sources: ResearchSource[];
  followUpQuestions: string[];
  rawMarkdown?: string;
  intelligence?: ResearchIntelligence;
  followUpThread?: FollowUpMessage[];
}

export interface ResearchHistoryItem {
  id: string;
  title?: string;
  query: string;
  depth: ResearchDepth;
  createdAt: string;
  sourceCount: number;
  status: "completed" | "failed";
  isSaved: boolean;
  isFavorite?: boolean;
  isSampleData?: boolean;
}

export interface UserSettings {
  defaultDepth: ResearchDepth;
  autoSaveHistory: boolean;
  includeSourcesInExport: boolean;
  compactCitations: boolean;
}
