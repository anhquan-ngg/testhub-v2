import apiClient from "@/lib/api-client";
import { ENDPOINTS } from "@/constants/endpoints";
import type {
  GeneratedChoiceQuestion,
  GenerationCommitResult,
  GenerationPage,
  QuestionGenerationBatch,
  QuestionGenerationItem,
  QuestionGenerationCommand,
  QuestionShareLink,
  ReviseAction,
  SharedQuestionSet,
} from "@/types/question-generation";

const routes = ENDPOINTS.QUESTION_GENERATION;

/** API operations use the existing cookie session; no AI tokens reach the browser. */
export const questionGenerationService = {
  async list(page = 1, signal?: AbortSignal, limit = 10) {
    return (
      await apiClient.get<GenerationPage<QuestionGenerationBatch>>(
        routes.BASE,
        { params: { page, limit }, signal },
      )
    ).data;
  },
  async create(command: QuestionGenerationCommand, key: string) {
    return (
      await apiClient.post<{
        batch_id: string;
        status: QuestionGenerationBatch["status"];
      }>(routes.BASE, command, { headers: { "Idempotency-Key": key } })
    ).data;
  },
  async get(id: string, signal?: AbortSignal) {
    return (
      await apiClient.get<QuestionGenerationBatch>(routes.DETAIL(id), {
        signal,
      })
    ).data;
  },
  async items(id: string, signal?: AbortSignal) {
    // A text batch has at most 20 questions, so a single page is complete.
    return (
      await apiClient.get<GenerationPage<QuestionGenerationItem>>(
        routes.ITEMS(id),
        { params: { limit: 100 }, signal },
      )
    ).data;
  },
  async edit(
    id: string,
    item: QuestionGenerationItem,
    data: GeneratedChoiceQuestion,
  ) {
    return (
      await apiClient.patch<QuestionGenerationItem>(routes.ITEM(id, item.id), {
        revision: item.revision,
        data,
      })
    ).data;
  },
  async review(
    id: string,
    item: QuestionGenerationItem,
    decision: "APPROVE" | "REJECT",
  ) {
    return (
      await apiClient.post<QuestionGenerationItem>(routes.REVIEW(id, item.id), {
        revision: item.revision,
        decision,
      })
    ).data;
  },
  /** One AI call per click; the rewrite is saved as an unapproved edit. */
  async revise(
    id: string,
    item: QuestionGenerationItem,
    action: ReviseAction,
  ) {
    return (
      await apiClient.post<QuestionGenerationItem>(
        routes.REVISE(id, item.id),
        { revision: item.revision, action },
        { timeout: 70_000 },
      )
    ).data;
  },
  /** Binary download; the caller saves it, nothing is cached in memory afterwards. */
  async exportSet(id: string, format: "docx" | "pdf", answers: boolean) {
    return (
      await apiClient.get<Blob>(routes.EXPORT(id), {
        params: { format, answers },
        responseType: "blob",
        timeout: 90_000,
      })
    ).data;
  },
  async createShare(
    id: string,
    input: { include_answers: boolean; ttl_days: 1 | 7 | 30 },
  ) {
    return (
      await apiClient.post<QuestionShareLink & { token: string }>(
        routes.SHARES(id),
        input,
      )
    ).data;
  },
  async shares(id: string) {
    return (await apiClient.get<QuestionShareLink[]>(routes.SHARES(id))).data;
  },
  async revokeShare(id: string, shareId: string) {
    await apiClient.delete(routes.SHARE(id, shareId));
  },
  async shared(token: string, signal?: AbortSignal) {
    return (
      await apiClient.get<SharedQuestionSet>(routes.SHARED(token), { signal })
    ).data;
  },
  async commit(id: string, items: { id: string; revision: number }[]) {
    return (
      await apiClient.post<GenerationCommitResult>(
        routes.COMMIT(id),
        { items },
        { timeout: 90_000 },
      )
    ).data;
  },
};
