import type { QuestionFormat } from "@/types/backend-enums";
import type {
  GenerationOptions,
  GenerationQuestionType,
  QuestionGenerationConfig,
} from "@/types/question-generation";
import { MAX_GENERATION_QUESTIONS } from "./generation-validation";

export const GENERATION_PRESET_IDS = [
  "REVIEW",
  "DEEP",
  "PRACTICE",
  "ANALYSIS",
] as const;
export type GenerationPresetId = (typeof GENERATION_PRESET_IDS)[number];

/** Share of questions per cognitive level; the largest remainder keeps the exact total. */
const PRESET_MIX: Record<
  GenerationPresetId,
  { type: GenerationQuestionType; weights: Partial<Record<QuestionFormat, number>> }
> = {
  REVIEW: { type: "SINGLE_CHOICE", weights: { KNOWLEDGE: 7, UNDERSTANDING: 3 } },
  DEEP: { type: "SINGLE_CHOICE", weights: { KNOWLEDGE: 2, UNDERSTANDING: 5, APPLYING: 3 } },
  PRACTICE: { type: "SINGLE_CHOICE", weights: { UNDERSTANDING: 3, APPLYING: 7 } },
  ANALYSIS: { type: "SINGLE_CHOICE", weights: { UNDERSTANDING: 2, APPLYING: 4, ADVANCED: 4 } },
};

/** Expand a preset into config rows totalling exactly `total` questions (1..20). */
export function presetConfigs(
  preset: GenerationPresetId,
  total: number,
): QuestionGenerationConfig[] {
  const count = Math.max(1, Math.min(MAX_GENERATION_QUESTIONS, Math.floor(total)));
  const { type, weights } = PRESET_MIX[preset];
  const entries = Object.entries(weights) as [QuestionFormat, number][];
  const sum = entries.reduce((value, [, weight]) => value + weight, 0);
  const rows = entries.map(([format, weight]) => {
    const exact = (weight / sum) * count;
    return { format, whole: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  let remaining = count - rows.reduce((value, row) => value + row.whole, 0);
  for (const row of [...rows].sort((a, b) => b.fraction - a.fraction)) {
    if (remaining <= 0) break;
    row.whole += 1;
    remaining -= 1;
  }
  return rows
    .filter((row) => row.whole > 0)
    .map((row) => ({ question_type: type, question_format: row.format, count: row.whole }));
}

/** The preset whose expansion equals the current rows, if any. */
export function matchingPreset(
  configs: QuestionGenerationConfig[],
): GenerationPresetId | null {
  const total = configs.reduce((value, config) => value + (Number.isFinite(config.count) ? config.count : 0), 0);
  if (total < 1 || total > MAX_GENERATION_QUESTIONS) return null;
  const key = (rows: QuestionGenerationConfig[]) =>
    JSON.stringify(
      rows
        .map(({ question_type, question_format, count }) => [question_type, question_format, count])
        .sort(),
    );
  return (
    GENERATION_PRESET_IDS.find((id) => key(presetConfigs(id, total)) === key(configs)) ?? null
  );
}

export const DEFAULT_GENERATION_OPTIONS: GenerationOptions = {
  teacher_note: "",
  output_language: "vi",
  reading_level: "GENERAL",
};

/** Send only what the lecturer changed, so default requests stay byte-identical to before. */
export function optionsPayload(
  options: GenerationOptions,
): GenerationOptions | undefined {
  const note = options.teacher_note?.trim() ?? "";
  if (
    !note &&
    options.output_language === "vi" &&
    options.reading_level === "GENERAL"
  )
    return undefined;
  return {
    output_language: options.output_language,
    reading_level: options.reading_level,
    ...(note ? { teacher_note: note } : {}),
  };
}
