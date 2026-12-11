import type { QuestionFormat } from "./backend-enums";

type GenerationChoiceType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE";
export type GenerationQuestionType = GenerationChoiceType | "ESSAY";

/** One requested row; questions are generated in row order. */
export type QuestionGenerationConfig = {
  question_type: GenerationQuestionType;
  question_format: QuestionFormat;
  count: number;
};

export type GenerationReadingLevel = "GENERAL" | "BASIC" | "ACADEMIC";
export type GenerationOutputLanguage = "vi" | "en";
export type ReviseAction =
  | "EASIER"
  | "HARDER"
  | "NEW_DISTRACTORS"
  | "STANDALONE";

/** Style preferences; they never change evidence or answer rules. */
export type GenerationOptions = {
  teacher_note?: string | null;
  output_language: GenerationOutputLanguage;
  reading_level: GenerationReadingLevel;
};

export type QuestionShareLink = {
  id: string;
  created_at?: string;
  include_answers: boolean;
  expires_at: string;
};

export type SharedQuestionSet = {
  title: string;
  include_answers: boolean;
  expires_at: string;
  questions: {
    number: number;
    text: string;
    multiple: boolean;
    options: { text: string; isCorrect?: boolean }[];
    /** Short-answer questions have no options; the answer is omitted on links without answers. */
    correct_answer?: string;
  }[];
};

/** text-generation.v1: command accepted by the NestJS batch endpoint. */
export type TextQuestionGenerationCommand = {
  topic_id: string;
  chapter_id: string;
  source: { mode: "text"; text: string };
  question_configs: QuestionGenerationConfig[];
  language: "vi";
  external_processing_consent: true;
};

export type DocumentQuestionGenerationCommand = Omit<
  TextQuestionGenerationCommand,
  "source"
> & { source: { mode: "document"; version_id: string; query: string } };
export type QuestionGenerationCommand =
  | TextQuestionGenerationCommand
  | DocumentQuestionGenerationCommand;
export type QuestionProvenance = {
  plan_item_id?: string;
  knowledge_title?: string;
  objective?: string;
  contract_version: "rag-generation.v1";
  profile_id: string;
  quality_status: "UNASSESSED";
  citations: {
    quote: string;
    chunk: {
      chunk_id: string;
      document_id: string;
      version_id: string;
      kind: "PAGE" | "SLIDE" | "NOTES";
      position: number;
      text: string;
      start_offset: number;
      end_offset: number;
      source_sha256: string;
      text_sha256: string;
    };
  }[];
};

/** Review payload uses arrays; NestJS serializes choices only for bank writes. */
export type GeneratedQuestion = {
  question_text: string;
  question_format: QuestionFormat;
} & (
  | {
      question_type: GenerationChoiceType;
      options: { text: string; isCorrect: boolean }[];
      correct_answer: null;
    }
  | {
      question_type: "ESSAY";
      options: [];
      correct_answer: string;
    }
);

// Current persisted states. Extra states must be added with backend transitions.
export type QuestionGenerationBatchStatus =
  | "WAITING_SOURCE"
  | "QUEUED"
  | "GENERATING"
  | "REVIEW_REQUIRED"
  | "COMPLETED"
  | "FAILED";

export type QuestionGenerationDraftStatus =
  | "VALID"
  | "APPROVED"
  | "INVALID"
  | "REJECTED"
  | "COMMITTED"
  | "SKIPPED";

/** Evidence failure for a 1-based slot in the frozen plan/config expansion. */
export type QuestionGenerationEvidenceIssue = {
  slot: number;
  reason: "INSUFFICIENT_EVIDENCE" | "NO_RETRIEVED_CONTEXT";
};

export type QuestionGenerationBatch = {
  plan_id?: string | null;
  plan_snapshot?: import("./knowledge-plan").FrozenPlan | null;
  id: string;
  topic_id: string;
  chapter_id: string | null;
  status: QuestionGenerationBatchStatus;
  sourceVersion?: {
    file_name: string;
    version: number;
    document_id: string;
  } | null;
  source_mode?: "text" | "document";
  source_version_id?: string | null;
  preparation_stage?: "EXTRACTING" | "INDEXING" | "READY" | null;
  /** Total of question_configs counts. */
  requested_count: number;
  total_items: number;
  question_configs: QuestionGenerationConfig[];
  error_code: string | null;
  /** Detail-only evidence diagnostics; absent/empty issues leave failing slots unknown. */
  error_details?: { issues: QuestionGenerationEvidenceIssue[] };
  created_at: string;
};
export type QuestionGenerationItem = {
  plan_item_id?: string | null;
  target_chapter_id?: string | null;
  id: string;
  source_index: number;
  revision: number;
  status: QuestionGenerationDraftStatus;
  data: GeneratedQuestion;
  provenance?: QuestionProvenance | null;
  errors: string[];
  warnings: string[];
  question_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  committed_at: string | null;
};
export type GenerationPage<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};
export type GenerationCommitResult = {
  batch_id: string;
  status: QuestionGenerationBatchStatus;
  questions: { item_id: string; question_id: string }[];
};
