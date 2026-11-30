"use client";

import { useState } from "react";
import axios from "axios";
import { CheckCircle2, ChevronDown, ChevronRight, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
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
  const [result, setResult] = useState<EvidencePreview | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "unavailable" | "stale" | "error">("idle");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const run = async () => {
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
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-3 sm:p-4" aria-label={t("title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
            <ShieldCheck className="size-4 text-[#0066cc]" aria-hidden="true" />
            {t("title")}
          </h3>
          <p className="mt-1 text-xs leading-5 text-neutral-600">{t("hint")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-9 cursor-pointer gap-1.5 whitespace-normal border-gray-300 bg-white"
          disabled={disabled || state === "loading" || plan.status === "WAITING_SOURCE" || plan.status === "PREPARING"}
          onClick={() => void run()}
        >
          {state === "loading" && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
          {t("run")}
        </Button>
      </div>
      {state !== "idle" && state !== "loading" && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {t(`state.${state}`)}
        </p>
      )}
      {result && (
        <div className="space-y-3" role="status">
          <p
            className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
              passed
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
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
          {warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-800">
              {warnings.map((warning) => (
                <li key={warning}>{t(`warnings.${warning}`)}</li>
              ))}
            </ul>
          )}
          <ul className="space-y-2">
            {result.items.map((item) => {
              const status: Status = knownStatuses.find((value) => value === item.status) ?? "UNKNOWN";
              const ok = status === "OK";
              const expanded = open[item.item_id] === true;
              return (
                <li
                  key={item.item_id}
                  className={`rounded-md border p-3 text-sm ${ok ? "border-emerald-100 bg-emerald-50/40" : "border-amber-200 bg-amber-50/60"}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold tabular-nums text-neutral-500">#{item.slot}</span>
                    <span className="min-w-0 break-words font-medium text-neutral-900">{item.knowledge_title}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                        ok ? "border-emerald-200 bg-white text-emerald-700" : "border-amber-300 bg-white text-amber-800"
                      }`}
                    >
                      {t(`status.${status}`)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-600">{item.objective}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {t("source", { units: unitLabel(item.source_units) })} ·{" "}
                    {t("metrics", { chars: item.substantive_chars, facts: item.fact_count })}
                  </p>
                  {!ok && <p className="mt-1 text-xs font-medium text-amber-900">{t(`guidance.${status}`)}</p>}
                  {item.excerpt ? (
                    <div className="mt-2">
                      <button
                        type="button"
                        className="flex cursor-pointer items-center gap-1 text-xs font-medium text-[#0066cc] hover:underline"
                        aria-expanded={expanded}
                        onClick={() => setOpen((value) => ({ ...value, [item.item_id]: !expanded }))}
                      >
                        {expanded ? (
                          <ChevronDown className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="size-3.5" aria-hidden="true" />
                        )}
                        {t("excerpt")}
                      </button>
                      {expanded && (
                        <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md border border-gray-200 bg-white p-2 text-xs leading-5 text-neutral-700">
                          {item.excerpt}
                        </pre>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className="text-xs leading-5 text-neutral-500">{t("limit")}</p>
        </div>
      )}
    </section>
  );
}
