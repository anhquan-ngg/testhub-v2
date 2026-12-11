"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, FileText, Loader2, Pencil, Wand2, X } from "lucide-react";
import { useGenerationLabels } from "./useGenerationLabels";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { MathRenderer } from "@/components/MathRenderer";
import type {
  GeneratedQuestion,
  QuestionGenerationItem,
  ReviseAction,
} from "@/types/question-generation";
import type { QuestionFormat } from "@/types/backend-enums";
import {
  GENERATION_QUESTION_FORMATS,
  MAX_SHORT_ANSWER_LENGTH,
  generationDraftSchema,
} from "./generation-validation";
import {
  formatClass,
  itemStatusClass,
  questionTypeClass,
} from "./generation-style";

type Props = {
  item: QuestionGenerationItem;
  selected: boolean;
  busy: boolean;
  editable: boolean;
  onSelect: (selected: boolean) => void;
  onEdit: (data: GeneratedQuestion) => Promise<boolean>;
  onReview: (decision: "APPROVE" | "REJECT") => Promise<boolean>;
  onRevise: (action: ReviseAction) => Promise<boolean>;
  onEditingChange: (id: string, editing: boolean) => void;
};

const REVISE_ACTIONS: ReviseAction[] = ["EASIER", "HARDER", "NEW_DISTRACTORS", "STANDALONE"];

const outlineAction = "h-auto min-h-9 max-w-full cursor-pointer whitespace-normal border-border bg-card text-brand-800 hover:bg-accent-100 hover:text-brand-900 dark:border-border dark:bg-card dark:hover:bg-accent-100";

/** One explicit edit/review unit. Editing never auto-approves the new revision. */
export function GenerationDraftCard({
  item,
  selected,
  busy,
  editable,
  onSelect,
  onEdit,
  onReview,
  onRevise,
  onEditingChange,
}: Props) {
  const t = useTranslations("shared.questionGeneration");
  const documentText = useTranslations("shared.learningDocuments");
  const qualityWarnings = (["AI_STEM_REFERS_TO_SOURCE", "AI_CORRECT_OPTION_STANDS_OUT", "AI_OPTIONS_NOT_DISTINCT"] as const).filter((warning) => item.warnings.includes(warning));
  const { questionFormat, questionType } = useGenerationLabels();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.data);
  const [invalid, setInvalid] = useState(false);
  const [reviseWorking, setReviseWorking] = useState(false);
  useEffect(
    () => () => onEditingChange(item.id, false),
    [item.id, onEditingChange],
  );
  const canEdit = editable && !["COMMITTED", "SKIPPED"].includes(item.status);
  const multiple = draft.question_type === "MULTIPLE_CHOICE";
  async function save() {
    const parsed = generationDraftSchema.safeParse(draft);
    if (!parsed.success) {
      setInvalid(true);
      return;
    }
    if (await onEdit(parsed.data)) {
      setEditing(false);
      setInvalid(false);
      onEditingChange(item.id, false);
    }
  }
  return (
    <Card className={cn("@container/draft min-w-0 gap-0 border-border bg-card py-0 shadow-sm", selected && "border-accent-400 ring-1 ring-accent-300")}>
      <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-t-xl border-b border-border bg-neutral-50 p-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <Checkbox
            aria-label={t("selectItem", { number: item.source_index })}
            checked={selected}
            disabled={
              busy || editing || item.status !== "APPROVED" || !editable
            }
            onCheckedChange={(value) => onSelect(value === true)}
          />
          <h3 className="rounded-md bg-accent-100 px-2 py-1 text-sm font-semibold text-brand-900">
            {t("questionNumber", { number: item.source_index })}
          </h3>
          <Badge variant="outline" className={itemStatusClass(item.status)}>
            {t(`itemStatus.${item.status}`)}
          </Badge>
        </div>
        <span className="text-xs text-neutral-700 tabular-nums">
          {t("revision", { revision: item.revision })}
        </span>
      </CardHeader>
      <CardContent className="min-w-0 space-y-4 p-4 sm:p-5">
        {!editing && (
          <div className="min-w-0 space-y-3">
            <MathRenderer
              content={item.data.question_text}
              className="overflow-x-auto font-semibold whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]"
            />
            {item.data.question_type === "ESSAY" ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-sm text-emerald-950">
                <p className="font-semibold">{t("shortAnswer.label")}</p>
                <MathRenderer
                  content={item.data.correct_answer}
                  className="min-w-0 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]"
                />
              </div>
            ) : (
              <ul className="grid min-w-0 gap-2 @min-[36rem]/draft:grid-cols-2" role="list">
                {item.data.options.map((option, index) => (
                  <li key={index} className={cn(
                    "flex min-w-0 items-start gap-2.5 rounded-lg border p-2.5 text-sm",
                    option.isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-border bg-neutral-50 text-foreground",
                  )}>
                    <span className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                      option.isCorrect ? "bg-emerald-100 text-emerald-900" : "bg-card text-neutral-700",
                    )}>
                      {String.fromCharCode(65 + index)}
                    </span>
                    <MathRenderer content={option.text} className="min-w-0 flex-1 overflow-x-auto [overflow-wrap:anywhere]" />
                    {option.isCorrect && (
                      <>
                        <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span className="sr-only">{t("correctAnswer")}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className={questionTypeClass(item.data.question_type)}
              >
                {questionType(item.data.question_type)}
              </Badge>
              <Badge
                variant="outline"
                className={formatClass(item.data.question_format)}
              >
                {questionFormat(item.data.question_format)}
              </Badge>
            </div>
          </div>
        )}
        {item.provenance?.knowledge_title && (
          <aside aria-label={t("planContext.title")} className="rounded-lg border border-accent-200 border-l-4 border-l-accent-400 bg-accent-100/50 p-3 [overflow-wrap:anywhere]">
            <p className="flex items-center gap-2 text-xs font-semibold text-brand-900">
              <FileText className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              {t("planContext.title")}
            </p>
            <p className="mt-1 text-xs leading-5 text-neutral-700">{t("planContext.hint")}</p>
            <dl className="mt-2 grid gap-2 text-sm leading-5 @min-[36rem]/draft:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-neutral-700">{t("planContext.topic")}</dt>
                <dd className="font-semibold text-brand-900">{item.provenance.knowledge_title}</dd>
              </div>
              {item.provenance.objective && (
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-neutral-700">{t("planContext.objective")}</dt>
                  <dd className="text-neutral-800">{item.provenance.objective}</dd>
                </div>
              )}
            </dl>
          </aside>
        )}
        {qualityWarnings.length > 0 && (
          <ul className="list-disc space-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 pl-7 text-sm text-amber-800">
            {qualityWarnings.map((warning) => (
              <li key={warning}>{t(`draftQuality.${warning}`)}</li>
            ))}
          </ul>
        )}
        {item.provenance && (
          <details className="group rounded-lg border border-accent-200 bg-accent-100/60 text-sm">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 font-medium text-brand-900 hover:bg-accent-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              <FileText className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="min-w-0 flex-1">{t("citationsTitle")}</span>
              <ChevronDown className="size-4 shrink-0 text-brand-700 motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-2 border-t border-accent-200 p-3 [overflow-wrap:anywhere]">
              <p className="text-neutral-700">{t("citationsHint")}</p>
              {item.warnings.includes("AI_SOURCE_RECHECK_AFTER_EDIT") && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                  {t("citationsEdited")}
                </p>
              )}
              {item.provenance.citations.map((citation, index) => (
                <section key={`${citation.chunk.chunk_id}-${index}`} className="rounded-lg border border-border bg-card p-3">
                  <h4 className="font-semibold text-foreground">
                    {documentText(`kind.${citation.chunk.kind}`, { position: citation.chunk.position })}
                  </h4>
                  <blockquote className="mt-1 border-l-2 border-accent-300 pl-3 whitespace-pre-wrap text-neutral-700">
                    {citation.quote}
                  </blockquote>
                </section>
              ))}
            </div>
          </details>
        )}

        {editing ? (
          <div className="min-w-0 space-y-4 rounded-lg border border-border bg-neutral-50 p-3 sm:p-4">
            <Label htmlFor={`question-${item.id}`}>{t("questionText")}</Label>
            <Textarea
              id={`question-${item.id}`}
              value={draft.question_text}
              className="bg-card dark:bg-card"
              disabled={busy}
              onChange={(event) =>
                setDraft({ ...draft, question_text: event.target.value })
              }
              rows={3}
            />
            {draft.question_type === "ESSAY" ? (
              <div className="space-y-2">
                <Label htmlFor={`answer-${item.id}`}>{t("shortAnswer.label")}</Label>
                <Textarea
                  id={`answer-${item.id}`}
                  aria-describedby={`answer-hint-${item.id}`}
                  className="min-h-9 bg-card dark:bg-card"
                  disabled={busy}
                  rows={1}
                  value={draft.correct_answer}
                  onChange={(event) => setDraft({ ...draft, correct_answer: event.target.value })}
                />
                <p id={`answer-hint-${item.id}`} className="text-xs text-neutral-700">
                  {t("shortAnswer.hint", { max: MAX_SHORT_ANSWER_LENGTH })}
                </p>
              </div>
            ) : (
              <fieldset className="space-y-3" disabled={busy}>
                <legend className="mb-2 text-sm font-medium">
                  {t(`optionsHint.${draft.question_type}`)}
                </legend>
                {draft.options.map((option, index) => (
                  <div key={index} className="flex min-w-0 items-center gap-2">
                    <input
                      type={multiple ? "checkbox" : "radio"}
                      className="size-4 shrink-0 cursor-pointer accent-accent-700 disabled:cursor-not-allowed"
                      name={`answer-${item.id}`}
                      aria-label={t("correctOption", {
                        option: String.fromCharCode(65 + index),
                      })}
                      checked={option.isCorrect}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          // Single choice keeps exactly one answer; multiple choice toggles.
                          options: draft.options.map(
                            (candidate, candidateIndex) => ({
                              ...candidate,
                              isCorrect: multiple
                                ? candidateIndex === index
                                  ? event.target.checked
                                  : candidate.isCorrect
                                : candidateIndex === index,
                            }),
                          ),
                        })
                      }
                    />
                    <Label
                      className="sr-only"
                      htmlFor={`${item.id}-option-${index}`}
                    >
                      {t("optionLabel", {
                        option: String.fromCharCode(65 + index),
                      })}
                    </Label>
                    <Input
                      id={`${item.id}-option-${index}`}
                      className="min-w-0 bg-card dark:bg-card"
                      value={option.text}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          options: draft.options.map(
                            (candidate, candidateIndex) =>
                              candidateIndex === index
                                ? { ...candidate, text: event.target.value }
                                : candidate,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </fieldset>
            )}
            <Label htmlFor={`level-${item.id}`}>{t("level")}</Label>
            <Select
              disabled={busy}
              value={draft.question_format}
              onValueChange={(value) =>
                setDraft({
                  ...draft,
                  question_format: value as QuestionFormat,
                })
              }
            >
              <SelectTrigger
                id={`level-${item.id}`}
                className="w-full min-w-0 cursor-pointer border-border bg-card dark:bg-card dark:hover:bg-accent-100"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GENERATION_QUESTION_FORMATS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {questionFormat(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {invalid && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {draft.question_type === "ESSAY"
                  ? t("shortAnswer.invalidDraft", { max: MAX_SHORT_ANSWER_LENGTH })
                  : t("invalidDraft")}
              </p>
            )}
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {t("editResetsApproval")}
            </p>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button
                type="button"
                className="h-auto min-h-9 max-w-full cursor-pointer whitespace-normal bg-accent-700 text-white hover:bg-accent-800"
                disabled={busy}
                onClick={() => void save()}
              >
                {t("save")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className={outlineAction}
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setInvalid(false);
                  onEditingChange(item.id, false);
                }}
              >
                {t("cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {item.question_id && (
              <p className="break-all text-xs text-muted-foreground">
                {t("bankId", { id: item.question_id })}
              </p>
            )}
            {canEdit && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={outlineAction}
                  disabled={busy}
                  onClick={() => {
                    setDraft(item.data);
                    setEditing(true);
                    onSelect(false);
                    onEditingChange(item.id, true);
                  }}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  {t("edit")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-auto min-h-9 cursor-pointer whitespace-normal bg-accent-700 text-white hover:bg-accent-800"
                  disabled={
                    busy ||
                    item.status === "APPROVED" ||
                    item.status === "INVALID"
                  }
                  onClick={() => void onReview("APPROVE")}
                >
                  <Check className="size-4" aria-hidden="true" />
                  {t("approve")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-auto min-h-9 cursor-pointer whitespace-normal border-red-200 bg-card text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-200 dark:bg-card dark:hover:bg-red-50"
                  disabled={busy || item.status === "REJECTED"}
                  onClick={() => void onReview("REJECT")}
                >
                  <X className="size-4" aria-hidden="true" />
                  {t("reject")}
                </Button>
              </div>
            )}
            {canEdit && item.data.question_type !== "ESSAY" && (
              <details className="group rounded-lg border border-border bg-neutral-50 text-sm">
                <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 font-medium text-brand-900 hover:bg-accent-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  {reviseWorking ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Wand2 className="size-4" aria-hidden="true" />}
                  <span className="min-w-0 flex-1">{reviseWorking ? t("revise.working") : t("revise.title")}</span>
                  <ChevronDown className="size-4 shrink-0 text-brand-700 motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="space-y-2 border-t border-border p-3">
                  <p className="text-xs leading-5 text-neutral-700">{t("revise.hint")}</p>
                  <div className="flex flex-wrap gap-2">
                    {REVISE_ACTIONS.map((action) => (
                      <Button
                        key={action}
                        type="button"
                        variant="outline"
                        size="sm"
                        className={outlineAction}
                        disabled={busy || reviseWorking}
                        onClick={() => {
                          setReviseWorking(true);
                          void onRevise(action).finally(() => setReviseWorking(false));
                        }}
                      >
                        {t(`revise.actions.${action}`)}
                      </Button>
                    ))}
                  </div>
                </div>
              </details>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
