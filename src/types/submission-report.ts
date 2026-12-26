import type { QuestionType } from "@/types/backend-enums";

export type ReportQuestion = {
  id: string;
  is_correct: boolean | null;
  score: number | string | null;
  answer?: string | null;
  options: string | null;
  question: {
    id: string;
    question_text: string;
    question_type: QuestionType;
    image_url?: string | null;
    options: string | null;
    correct_answer?: string | null;
  };
};

export type ReportSubmission = {
  id: string;
  status?: string;
  start_time: string | null;
  end_time: string | null;
  total_score: number | string | null;
  rating: string | null;
  student?: { full_name?: string; email?: string } | null;
  exam: {
    title: string;
    practice: boolean;
    mode: string;
    sample_size?: number | null;
    distribution?: string | null;
    _count: { questions: number };
  };
  questions?: ReportQuestion[];
};
