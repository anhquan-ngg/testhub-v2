"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { questionGenerationService as api } from "@/services/questionGenerationService";
import { MathRenderer } from "@/components/MathRenderer";
import { cn } from "@/lib/utils";
import type { SharedQuestionSet } from "@/types/question-generation";

/** Read-only view for a token link; no login, no sources, answers only when the link allows. */
export function SharedQuestionSetView({ token }: { token: string }) {
  const t = useTranslations("shared.questionGeneration");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<({ token: string } & (
    | { set: SharedQuestionSet | null }
    | { failed: true }
  )) | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    api
      .shared(token, controller.signal)
      .then((set) => {
        if (!controller.signal.aborted) setResult({ token, set });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult(isAxiosError(error) && error.response?.status === 404
          ? { token, set: null }
          : { token, failed: true });
      });
    return () => controller.abort();
  }, [token, attempt]);

  if (result?.token !== token)
    return <p role="status" className="p-8 text-center text-sm text-neutral-600">{t("shared.loading")}</p>;
  if ("failed" in result)
    return (
      <div className="mx-auto max-w-xl space-y-3 p-8 text-center text-sm text-neutral-700">
        <p role="alert">{t("shared.loadFailed")}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => {
          setResult(null);
          setAttempt((current) => current + 1);
        }}>
          {t("shared.retry")}
        </Button>
      </div>
    );
  const { set } = result;
  if (!set)
    return <p role="alert" className="mx-auto max-w-xl p-8 text-center text-sm text-neutral-700">{t("shared.notFound")}</p>;

  return <SharedQuestionSetContent set={set} />;
}

/** Render only the questions and answers exposed by the read-only share. */
export function SharedQuestionSetContent({ set }: { set: SharedQuestionSet }) {
  const t = useTranslations("shared.questionGeneration");
  const locale = useLocale();

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-foreground [overflow-wrap:anywhere]">{set.title}</h1>
        <p className="text-xs text-neutral-600">
          {t("shared.expires", {
            date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(set.expires_at)),
          })}
        </p>
      </header>
      {set.questions.map((question) => (
        <section key={question.number} className="space-y-2 rounded-lg border border-border bg-card p-4">
          <div className="flex gap-2 font-semibold text-foreground">
            <span>{question.number}.</span>
            <MathRenderer content={question.text} className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]" />
          </div>
          {question.options.length === 0 ? (
            <div className="space-y-2">
              <p className="text-xs italic text-neutral-600">{t("shared.shortAnswerPrompt")}</p>
              <div aria-hidden="true" className="h-7 border-b border-dashed border-border" />
              {set.include_answers && question.correct_answer && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-sm text-emerald-950">
                  <p className="font-semibold">{t("shared.answerKey")}</p>
                  <MathRenderer content={question.correct_answer} className="overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]" />
                </div>
              )}
            </div>
          ) : (
            <>
              {question.multiple && <p className="text-xs italic text-neutral-600">{t("shared.multiple")}</p>}
              <ol className="grid gap-2" role="list">
                {question.options.map((option, index) => (
                  <li
                    key={index}
                    className={cn(
                      "flex min-w-0 items-start gap-2.5 rounded-lg border p-2.5 text-sm",
                      set.include_answers && option.isCorrect ? "border-emerald-200 bg-emerald-50" : "border-border bg-neutral-50",
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-card text-xs font-semibold">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <MathRenderer content={option.text} className="min-w-0 flex-1 [overflow-wrap:anywhere]" />
                    {set.include_answers && option.isCorrect && (
                      <>
                        <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span className="sr-only">{t("correctAnswer")}</span>
                      </>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      ))}
    </main>
  );
}
