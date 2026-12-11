"use client";
import { useTranslations } from "next-intl";
import { ChevronDown, ClipboardCheck } from "lucide-react";
import { useGenerationLabels } from "./useGenerationLabels";
import type { FrozenPlan } from "@/types/knowledge-plan";
import type { QuestionGenerationItem } from "@/types/question-generation";
import { Badge } from "@/components/ui/badge";
import { formatClass, questionTypeClass } from "./generation-style";

/** Compare frozen requested cells with validated drafts and explicit bank commits. */
export function PlanCoverage({
  plan,
  items,
}: {
  plan: FrozenPlan;
  items: QuestionGenerationItem[];
}) {
  const t = useTranslations("shared.questionGeneration.plan");
  const { questionFormat, questionType } = useGenerationLabels();
  const path = (id: string) => {
    const names: string[] = [],
      seen = new Set<string>();
    let node = plan.nodes.find((value) => value.id === id);
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      names.unshift(node.name);
      node = plan.nodes.find((value) => value.id === node?.parent_id);
    }
    return names.join(" / ");
  };
  return (
    <details className="group min-w-0 rounded-xl border border-border bg-card text-sm shadow-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-2 font-semibold text-foreground hover:bg-accent-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <ClipboardCheck className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
        <span className="min-w-0 flex-1">{t("coverage")}</span>
        <ChevronDown className="size-4 shrink-0 text-brand-700 motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="space-y-2 border-t border-border p-3 sm:p-4" role="list">
        {plan.items.map((cell) => {
          const drafts = items.filter((item) => item.plan_item_id === cell.id);
          return (
            <li
              key={cell.id}
              className="rounded-lg border border-border bg-neutral-50 p-3 [overflow-wrap:anywhere]"
            >
              <p className="flex flex-wrap items-center gap-2 font-medium text-neutral-900">
                {path(cell.node_id)}
                <Badge
                  variant="outline"
                  className={questionTypeClass(cell.question_type)}
                >
                  {questionType(cell.question_type)}
                </Badge>
                <Badge
                  variant="outline"
                  className={formatClass(cell.question_format)}
                >
                  {questionFormat(cell.question_format)}
                </Badge>
              </p>
              <p className="mt-1 text-neutral-700">{cell.objective}</p>
              <p className="text-xs text-neutral-500">
                {cell.source_units
                  .map((unit) => `${unit.kind}:${unit.position}`)
                  .join(", ")}
              </p>
              <p className="mt-2 inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
                {t("coverageCounts", {
                  requested: cell.count,
                  generated: drafts.length,
                  approved: drafts.filter((item) =>
                    ["APPROVED", "COMMITTED"].includes(item.status),
                  ).length,
                  committed: drafts.filter(
                    (item) => item.status === "COMMITTED",
                  ).length,
                })}
              </p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
