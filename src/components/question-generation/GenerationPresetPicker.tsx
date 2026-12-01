"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { QuestionGenerationConfig } from "@/types/question-generation";
import {
  GENERATION_PRESET_IDS,
  matchingPreset,
  presetConfigs,
  type GenerationPresetId,
} from "./generation-presets";
import { MAX_GENERATION_QUESTIONS } from "./generation-validation";

type Props = {
  configs: QuestionGenerationConfig[];
  disabled: boolean;
  onSelect: (configs: QuestionGenerationConfig[]) => void;
};

/** One click fills the config table with a cognitive-level mix for the chosen purpose. */
export function GenerationPresetPicker({ configs, disabled, onSelect }: Props) {
  const t = useTranslations("shared.questionGeneration.presets");
  const total = configs.reduce(
    (sum, row) => sum + (Number.isFinite(row.count) ? row.count : 0),
    0,
  );
  const active = matchingPreset(configs);
  // Keep the lecturer's current total so choosing a purpose never silently changes the size.
  const size = total >= 1 && total <= MAX_GENERATION_QUESTIONS ? total : 10;

  return (
    <div className="min-w-0 space-y-2">
      <div>
        <h2 className="text-sm font-semibold text-neutral-900">{t("title")}</h2>
        <p className="text-xs leading-5 text-neutral-700">{t("hint")}</p>
      </div>
      <div
        role="group"
        aria-label={t("title")}
        className="grid min-w-0 gap-2 @min-[36rem]/config:grid-cols-2"
      >
        {GENERATION_PRESET_IDS.map((id: GenerationPresetId) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            aria-pressed={active === id}
            disabled={disabled}
            className={cn(
              "h-auto min-h-14 cursor-pointer flex-col items-start gap-0.5 whitespace-normal border-border bg-card px-3 py-2 text-left hover:bg-accent-100",
              active === id && "border-accent-400 bg-accent-100 ring-1 ring-accent-300",
            )}
            onClick={() => onSelect(presetConfigs(id, size))}
          >
            <span className="text-sm font-semibold text-foreground">
              {t(`items.${id}.name`)}
            </span>
            <span className="text-xs font-normal text-neutral-700">
              {t(`items.${id}.description`)}
            </span>
          </Button>
        ))}
      </div>
      {!active && (
        <p role="status" className="text-xs text-neutral-600">
          {t("custom")}
        </p>
      )}
    </div>
  );
}
