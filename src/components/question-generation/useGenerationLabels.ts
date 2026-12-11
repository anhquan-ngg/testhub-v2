import { useTranslations } from "next-intl";
import { useEnumLabels } from "@/i18n/useEnumLabels";
import type { GenerationQuestionType } from "@/types/question-generation";

/** Use the short-answer label only in generation, leaving the bank's essay label intact. */
export function useGenerationLabels() {
  const t = useTranslations("shared.questionGeneration");
  const { questionFormat, questionType } = useEnumLabels();
  return {
    questionFormat,
    questionType: (type: GenerationQuestionType) =>
      type === "ESSAY" ? t("shortAnswer.type") : questionType(type),
  };
}
