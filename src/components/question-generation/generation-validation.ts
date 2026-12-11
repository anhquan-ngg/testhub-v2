import { z } from "zod";
// Keep these limits and rules aligned with the backend question-generation contract.
export const MAX_GENERATION_QUESTIONS = 20;
export const MAX_GENERATION_CONFIGS = 20;
const choiceTypes = ["SINGLE_CHOICE", "MULTIPLE_CHOICE"] as const;
export const GENERATION_QUESTION_TYPES = [...choiceTypes, "ESSAY"] as const;
export const GENERATION_QUESTION_FORMATS = [
  "KNOWLEDGE",
  "UNDERSTANDING",
  "APPLYING",
  "ADVANCED",
] as const;

/** SINGLE_CHOICE has one correct option; MULTIPLE_CHOICE has two or more, never all. */
function hasValidChoiceAnswers(
  questionType: (typeof choiceTypes)[number],
  options: { isCorrect: boolean }[],
) {
  const correct = options.filter((option) => option.isCorrect).length;
  return questionType === "SINGLE_CHOICE"
    ? correct === 1
    : correct >= 2 && correct < options.length;
}

const text = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .refine(
      (value) =>
        Array.from(value).length >= min && Array.from(value).length <= max,
    );

export const MAX_SHORT_ANSWER_LENGTH = 200;

const draftFields = {
  question_text: text(2_000),
  question_format: z.enum(GENERATION_QUESTION_FORMATS),
};

const choiceDraftSchema = z
  .strictObject({
    ...draftFields,
    options: z
      .array(z.object({ text: text(500), isCorrect: z.boolean() }).strict())
      .length(4),
    question_type: z.enum(choiceTypes),
    correct_answer: z.null(),
  })
  .refine(
    ({ question_type, options }) =>
      hasValidChoiceAnswers(question_type, options) &&
      new Set(options.map((option) => option.text.toLowerCase())).size === 4,
  );

const shortAnswerDraftSchema = z.strictObject({
  ...draftFields,
  question_type: z.literal("ESSAY"),
  options: z.tuple([]),
  correct_answer: text(MAX_SHORT_ANSWER_LENGTH).refine(
    (value) => !/[\n\r\v\f\u0085\u2028\u2029]/u.test(value),
  ),
});

export const generationDraftSchema = z.discriminatedUnion("question_type", [
  choiceDraftSchema,
  shortAnswerDraftSchema,
]);

export const questionConfigsSchema = z
  .array(
    z
      .object({
        question_type: z.enum(GENERATION_QUESTION_TYPES),
        question_format: z.enum(GENERATION_QUESTION_FORMATS),
        count: z.number().int().min(1).max(MAX_GENERATION_QUESTIONS),
      })
      .strict(),
  )
  .min(1)
  .max(MAX_GENERATION_CONFIGS)
  .refine(
    (configs) =>
      configs.reduce((total, config) => total + config.count, 0) <=
      MAX_GENERATION_QUESTIONS,
  );

export const generationCommandSchema = z
  .object({
    topic_id: z.uuid(),
    chapter_id: z.uuid(),
    source: z.discriminatedUnion("mode", [
      z.object({ mode: z.literal("text"), text: text(20_000, 20) }).strict(),
      z
        .object({
          mode: z.literal("document"),
          version_id: z.uuid(),
          query: text(400, 0).default(""),
        })
        .strict(),
    ]),
    question_configs: questionConfigsSchema,
    language: z.literal("vi"),
    external_processing_consent: z.literal(true),
  })
  .strict();

export const documentGenerationSettingsSchema = generationCommandSchema
  .omit({ source: true })
  .extend({ chapter_id: z.uuid().optional(), query: text(400, 0) });
