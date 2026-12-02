"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  GenerationOptions,
  GenerationOutputLanguage,
  GenerationReadingLevel,
} from "@/types/question-generation";

export const MAX_TEACHER_NOTE = 500;
const LANGUAGES: GenerationOutputLanguage[] = ["vi", "en"];
const LEVELS: GenerationReadingLevel[] = ["GENERAL", "BASIC", "ACADEMIC"];

type Props = {
  value: GenerationOptions;
  disabled: boolean;
  onChange: (value: GenerationOptions) => void;
};

/** Wording preferences only: language, reading level and a lecturer note. */
export function GenerationOptionsForm({ value, disabled, onChange }: Props) {
  const t = useTranslations("shared.questionGeneration.options");
  const id = useId();
  const note = value.teacher_note ?? "";
  return (
    <div className="min-w-0 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-neutral-900">{t("title")}</h2>
        <p className="text-xs leading-5 text-neutral-700">{t("hint")}</p>
      </div>
      <div className="grid min-w-0 gap-3 @min-[36rem]/config:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-language`} className="text-xs font-medium text-neutral-500">
            {t("language")}
          </Label>
          <Select
            value={value.output_language}
            disabled={disabled}
            onValueChange={(next) =>
              onChange({ ...value, output_language: next as GenerationOutputLanguage })
            }
          >
            <SelectTrigger id={`${id}-language`} className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((language) => (
                <SelectItem key={language} value={language}>
                  {t(`languages.${language}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-level`} className="text-xs font-medium text-neutral-500">
            {t("level")}
          </Label>
          <Select
            value={value.reading_level}
            disabled={disabled}
            onValueChange={(next) =>
              onChange({ ...value, reading_level: next as GenerationReadingLevel })
            }
          >
            <SelectTrigger id={`${id}-level`} className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVELS.map((level) => (
                <SelectItem key={level} value={level}>
                  {t(`levels.${level}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={`${id}-note`} className="text-xs font-medium text-neutral-500">
          {t("note")}
        </Label>
        <Textarea
          id={`${id}-note`}
          rows={3}
          value={note}
          disabled={disabled}
          maxLength={MAX_TEACHER_NOTE}
          placeholder={t("notePlaceholder")}
          onChange={(event) => onChange({ ...value, teacher_note: event.target.value })}
        />
        <p aria-live="polite" className="text-right text-xs text-neutral-600 tabular-nums">
          {t("noteCount", { count: Array.from(note).length, max: MAX_TEACHER_NOTE })}
        </p>
      </div>
    </div>
  );
}
