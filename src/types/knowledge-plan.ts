import type { GenerationQuestionType, QuestionGenerationConfig } from "./question-generation";
import type { QuestionFormat } from "./backend-enums";

export type SourceUnit = { kind: "PAGE" | "SLIDE" | "NOTES"; position: number };
export type PlanNode = {
  id: string;
  parent_id: string | null;
  name: string;
  source_units: SourceUnit[];
};
export type MatrixRow = {
  id: string;
  node_id: string;
  objective: string;
  question_type: GenerationQuestionType;
  source_units: SourceUnit[];
  counts: Record<QuestionFormat, number>;
};
export type PlanMatrix = { nodes: PlanNode[]; rows: MatrixRow[] };
export type FrozenPlan = {
  plan_id: string;
  revision: number;
  nodes: PlanNode[];
  items: {
    id: string;
    node_id: string;
    knowledge_title: string;
    objective: string;
    source_units: SourceUnit[];
    question_type: GenerationQuestionType;
    question_format: QuestionFormat;
    count: number;
  }[];
};
export type EvidencePreviewItem = {
  slot: number;
  item_id: string;
  row_id: string;
  node_id: string;
  knowledge_title: string;
  objective: string;
  question_type: GenerationQuestionType;
  question_format: QuestionFormat;
  source_units: SourceUnit[];
  status: string;
  body_chars: number;
  substantive_chars: number;
  fact_count: number;
  reason?: string | null;
  excerpt?: string | null;
};
/** Read-only result for one saved revision; never an approval. */
export type EvidencePreview = {
  plan_id: string;
  revision: number;
  evidence_sufficient: boolean;
  request_satisfied: boolean;
  warnings: string[];
  items: EvidencePreviewItem[];
};
export type PlanSourceProgress = {
  stage: "EXTRACTING" | "INDEXING" | "OUTLINING";
  completed_chunks: number;
  total_chunks: number;
  percent: number | null;
  index_status: string | null;
  error_code: string | null;
};
export type KnowledgePlan = {
  id: string;
  topic_id: string;
  source_version_id: string;
  revision: number;
  status:
    | "WAITING_SOURCE"
    | "PREPARING"
    | "REVIEW_REQUIRED"
    | "APPROVED"
    | "FAILED";
  error_code: string | null;
  /** Optional for compatibility while the progress-enabled API rolls out. */
  source_progress?: PlanSourceProgress | null;
  /** Questions the batch must contain; the matrix has to add up to it. */
  target_total: number | null;
  sourceVersion: { file_name: string; document_id?: string };
  question_configs?: QuestionGenerationConfig[];
  matrix: PlanMatrix | null;
  content_map: {
    nodes: (PlanNode & { origin: "HEADING" | "INFERRED"; evidence: string })[];
    source_units: SourceUnit[];
    warnings: string[];
  } | null;
  chapter_matches?: {
    node_id: string;
    chapter_id: string | null;
    ambiguous: boolean;
  }[];
};
