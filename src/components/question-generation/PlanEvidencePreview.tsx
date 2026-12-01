"use client";

import { useId, useState } from "react";
import axios from "axios";
import { CheckCircle2, ChevronDown, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { knowledgePlanService } from "@/services/knowledgePlanService";
import type { EvidencePreview, KnowledgePlan } from "@/types/knowledge-plan";

const knownStatuses = [
  "OK",
  "THIN_TEXT",
  "NO_TEXT",
  "TITLE_ONLY",
  "OCR_INCOMPLETE",
  "INSUFFICIENT_DEPTH",
  "SOURCE_MISSING",
  "OBJECTIVE_MISMATCH",
] as const;
type Status = (typeof knownStatuses)[number] | "UNKNOWN";
const knownWarnings = [
  "PLAN_TOP_LEVEL_COVERAGE_INCOMPLETE",
  "PLAN_LEAF_COVERAGE_INCOMPLETE",
  "PLAN_SHARED_SOURCE_SCOPE",
  "PLAN_MATRIX_CONFIG_MISMATCH",
  "PLAN_HIGHER_COGNITION_REQUIRES_EVIDENCE",
] as const;

const unitLabel = (units: { kind: string; position: number }[]) =>
  units.map((unit) => `${unit.kind}:${unit.position}`).join(", ");

/** Read-only, explicit check of the saved revision; it never edits, approves, retries or generates. */
export function PlanEvidencePreview({ plan, disabled }: { plan: KnowledgePlan; disabled: boolean }) {
  const t = useTranslations("shared.questionGeneration.plan.evidencePreview");
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState<EvidencePreview | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "unavailable" | "stale" | "error">("idle");
  const loading = state === "loading";
  const error = state !== "idle" && state !== "loading" ? state : null;

  const run = async () => {
    setExpanded(true);
    setState("loading");
    setResult(null);
    try {
      setResult(await knowledgePlanService.evidencePreview(plan));
      setState("idle");
    } catch (caught) {
      const status = axios.isAxiosError(caught) ? caught.response?.status : undefined;
      setState(status === 503 ? "unavailable" : status === 409 ? "stale" : "error");
    }
  };

  const failed = result?.items.filter((item) => item.status !== "OK") ?? [];
  const passed = failed.length === 0 && result?.request_satisfied === true && result.evidence_sufficient;
  const warnings = (result?.warnings ?? []).filter((value): value is (typeof knownWarnings)[number] =>
    (knownWarnings as readonly string[]).includes(value),
  );
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card shadow-xs" aria-label={t("title")}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:p-4">
        <h3 className="min-w-0 flex-1 basis-64">
          <Button
            type="button"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setExpanded((value) => !value)}
            className="h-auto min-h-10 w-full cursor-pointer justify-start gap-2.5 px-1 py-1 text-left whitespace-normal text-foreground hover:bg-accent-100"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-accent-200 bg-accent-100 text-accent-700">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 font-semibold">{t("title")}</span>
            <ChevronDown className={cn("size-4 text-accent-700 motion-safe:transition-transform", expanded && "rotate-180")} aria-hidden="true" />
          </Button>
        </h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="ml-auto h-auto min-h-9 max-w-full cursor-pointer whitespace-normal border-accent-200 bg-accent-100 text-accent-800 hover:border-accent-300 hover:bg-accent-200 hover:text-accent-900 dark:border-accent-200 dark:bg-accent-100 dark:hover:bg-accent-200"
          disabled={disabled || loading || plan.status === "WAITING_SOURCE" || plan.status === "PREPARING"}
          onClick={() => void run()}
        >
          {loading && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
          {t(loading ? "checking" : "run")}
        </Button>
      </div>
      <div role="status">
        {loading && <span className="sr-only">{t("checking")}</span>}
        {result && (
          <p className={cn(
            "mx-3 mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm sm:mx-4",
            passed ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900",
          )}>
            {passed ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {passed
                ? t("allOk", { count: result.items.length })
                : failed.length > 0
                  ? t("someFailed", { failed: failed.length, count: result.items.length })
                  : t("notReady")}
            </span>
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="mx-3 mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:mx-4">
          {t(`state.${error}`)}
        </p>
      )}
      <div id={panelId} hidden={!expanded} className="space-y-3 border-t border-border bg-neutral-50 p-3 sm:p-4">
        <p className="text-xs leading-5 text-neutral-700">{t("hint")}</p>
        {result && (
          <>
            {warnings.length > 0 && (
              <ul className="list-disc space-y-1 rounded-lg border border-amber-200 bg-amber-50 py-2 pr-3 pl-7 text-xs leading-5 text-amber-900">
                {warnings.map((warning) => (
                  <li key={warning}>{t(`warnings.${warning}`)}</li>
                ))}
              </ul>
            )}
            {result.items.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border bg-card" role="list">
                {result.items.map((item) => {
                  const status: Status = knownStatuses.find((value) => value === item.status) ?? "UNKNOWN";
                  const ok = status === "OK";
                  return (
                    <li key={item.item_id} className="flex min-w-0 gap-2.5 p-3 sm:gap-3">
                      <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-accent-100 px-1.5 text-xs font-semibold text-accent-800 tabular-nums">
                        #{item.slot}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1 text-xs leading-5 text-neutral-700 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <h4 className="min-w-0 text-sm font-semibold text-foreground">{item.knowledge_title}</h4>
                          <Badge variant="outline" className={ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"}>
                            {t(`status.${status}`)}
                          </Badge>
                        </div>
                        <p>{item.objective}</p>
                        <p className="flex flex-wrap gap-x-3 font-medium">
                          <span>{t("source", { units: unitLabel(item.source_units) })}</span>
                          <span>{t("metrics", { chars: item.substantive_chars, facts: item.fact_count })}</span>
                        </p>
                        {!ok && <p className="font-medium text-amber-900">{t(`guidance.${status}`)}</p>}
                        {item.excerpt && (
                          <details className="group mt-1">
                            <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-md py-1.5 text-xs font-medium text-accent-800 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                              <ChevronDown className="size-3.5 shrink-0 -rotate-90 group-open:rotate-0" aria-hidden="true" />
                              {t("excerpt")}
                            </summary>
                            <p className="max-h-48 overflow-auto rounded-md border border-border bg-neutral-50 p-2 whitespace-pre-wrap" tabIndex={0}>
                              {item.excerpt}
                            </p>
                          </details>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs leading-5 text-neutral-700">{t("limit")}</p>
          </>
        )}
      </div>
    </section>
  );
}
