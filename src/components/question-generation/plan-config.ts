import { GENERATION_QUESTION_FORMATS as levels } from "./generation-validation";
import type { QuestionGenerationConfig } from "@/types/question-generation";
import type { PlanMatrix } from "@/types/knowledge-plan";

export type ConfigQuota = {
  question_type: QuestionGenerationConfig["question_type"];
  question_format: QuestionGenerationConfig["question_format"];
  requested: number;
  planned: number;
};

/** Requested count versus planned count per type × cognitive level; mirrors the backend's exact-quota check. */
export function configQuotas(
  matrix: Pick<PlanMatrix, "rows">,
  configs: QuestionGenerationConfig[] | undefined,
): ConfigQuota[] {
  if (!configs?.length) return [];
  const quotas = new Map<string, ConfigQuota>();
  const touch = (
    type: ConfigQuota["question_type"],
    format: ConfigQuota["question_format"],
  ) => {
    const key = `${type}/${format}`;
    const value = quotas.get(key) ?? {
      question_type: type,
      question_format: format,
      requested: 0,
      planned: 0,
    };
    quotas.set(key, value);
    return value;
  };
  for (const config of configs)
    touch(config.question_type, config.question_format).requested += config.count;
  for (const row of matrix.rows)
    for (const level of levels) {
      const count = Number.isFinite(row.counts[level]) ? row.counts[level] : 0;
      if (count > 0) touch(row.question_type, level).planned += count;
    }
  return [...quotas.values()];
}

/** Quotas whose planned count differs from the request; empty when the matrix satisfies the saved configuration. */
export function configMismatches(
  matrix: Pick<PlanMatrix, "rows">,
  configs: QuestionGenerationConfig[] | undefined,
): ConfigQuota[] {
  return configQuotas(matrix, configs).filter(
    (quota) => quota.requested !== quota.planned,
  );
}
