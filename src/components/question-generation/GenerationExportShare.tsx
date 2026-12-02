"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Copy, Download, Link2, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { questionGenerationService as api } from "@/services/questionGenerationService";
import type { QuestionShareLink } from "@/types/question-generation";

type Props = { batchId: string; exportable: number; disabled: boolean };
const TTLS = [1, 7, 30] as const;

/** Save a browser download without keeping the blob referenced afterwards. */
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Export drafts as Word/PDF and manage revocable read-only links. */
export function GenerationExportShare({ batchId, exportable, disabled }: Props) {
  const t = useTranslations("shared.questionGeneration");
  const locale = useLocale();
  const [answers, setAnswers] = useState(false);
  const [shareAnswers, setShareAnswers] = useState(false);
  const [ttl, setTtl] = useState<(typeof TTLS)[number]>(7);
  const [working, setWorking] = useState<"docx" | "pdf" | "share" | null>(null);
  const [links, setLinks] = useState<QuestionShareLink[]>([]);
  const [listState, setListState] = useState<"loading" | "ready" | "error">("loading");
  const [fresh, setFresh] = useState<{ id: string; url: string } | null>(null);
  const listRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++listRequest.current;
    setListState("loading");
    try {
      const result = await api.shares(batchId);
      if (request !== listRequest.current) return;
      setLinks(result);
      setListState("ready");
    } catch {
      if (request === listRequest.current) setListState("error");
    }
  }, [batchId]);
  useEffect(() => {
    void load();
    return () => { listRequest.current += 1; };
  }, [load]);

  async function download(format: "docx" | "pdf") {
    setWorking(format);
    try {
      save(await api.exportSet(batchId, format, answers), `question-set.${format}`);
    } catch {
      toast.error(t("export.failed"));
    } finally {
      setWorking(null);
    }
  }
  async function create() {
    setWorking("share");
    try {
      const share = await api.createShare(batchId, { include_answers: shareAnswers, ttl_days: ttl });
      setFresh({ id: share.id, url: `${window.location.origin}/${locale}/shared/${share.token}` });
      await load();
    } catch {
      toast.error(t("share.failed"));
    } finally {
      setWorking(null);
    }
  }
  async function revoke(id: string) {
    try {
      await api.revokeShare(batchId, id);
      setLinks((current) => current.filter((link) => link.id !== id));
      setFresh((current) => current?.id === id ? null : current);
      toast.success(t("share.revoked"));
      await load();
    } catch {
      toast.error(t("share.failed"));
    }
  }
  async function copy() {
    if (!fresh) return;
    try {
      await navigator.clipboard.writeText(fresh.url);
      toast.success(t("share.copied"));
    } catch {
      toast.error(t("share.failed"));
    }
  }

  const busy = disabled || working !== null;
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  return (
    <div className="grid min-w-0 gap-4 @min-[44rem]/generation:grid-cols-2">
      <section aria-label={t("export.title")} className="min-w-0 space-y-3 rounded-lg border border-border bg-neutral-50 p-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("export.title")}</h3>
          <p className="text-xs leading-5 text-neutral-700">{t("export.hint")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="export-answers" checked={answers} disabled={busy} onCheckedChange={(v) => setAnswers(v === true)} />
          <Label htmlFor="export-answers" className="text-sm">{t("export.answers")}</Label>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["docx", "pdf"] as const).map((format) => (
            <Button key={format} type="button" variant="outline" size="sm" className="h-auto min-h-9 cursor-pointer whitespace-normal bg-card" disabled={busy || exportable < 1} onClick={() => void download(format)}>
              {working === format ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
              {working === format ? t("export.working") : t(`export.${format}`)}
            </Button>
          ))}
        </div>
        {exportable < 1 && <p role="status" className="text-xs text-neutral-600">{t("export.empty")}</p>}
      </section>

      <section aria-label={t("share.title")} className="min-w-0 space-y-3 rounded-lg border border-border bg-neutral-50 p-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("share.title")}</h3>
          <p className="text-xs leading-5 text-neutral-700">{t("share.hint")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="share-answers" checked={shareAnswers} disabled={busy} onCheckedChange={(v) => setShareAnswers(v === true)} />
          <Label htmlFor="share-answers" className="text-sm">{t("share.withAnswers")}</Label>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="share-ttl" className="text-xs text-neutral-500">{t("share.ttl")}</Label>
            <Select value={String(ttl)} disabled={busy} onValueChange={(v) => setTtl(Number(v) as (typeof TTLS)[number])}>
              <SelectTrigger id="share-ttl" className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TTLS.map((days) => (
                  <SelectItem key={days} value={String(days)}>{t(`share.ttlOptions.${days}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" size="sm" className="h-auto min-h-9 cursor-pointer whitespace-normal bg-accent-700 text-white hover:bg-accent-800" disabled={busy || exportable < 1} onClick={() => void create()}>
            {working === "share" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
            {t("share.create")}
          </Button>
        </div>
        {fresh && (
          <div role="status" className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
            <p>{t("share.created")}</p>
            <div className="flex items-center gap-2">
              <input readOnly aria-label={t("share.title")} value={fresh.url} className="min-w-0 flex-1 rounded border border-amber-200 bg-card px-2 py-1 text-xs text-foreground" onFocus={(event) => event.currentTarget.select()} />
              <Button type="button" size="sm" variant="outline" className="cursor-pointer bg-card" onClick={() => void copy()}>
                <Copy className="size-4" aria-hidden="true" />{t("share.copy")}
              </Button>
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <h4 className="text-xs font-semibold text-neutral-700">{t("share.active")}</h4>
          {listState === "loading" && <p role="status" className="text-xs text-neutral-600">{t("share.loading")}</p>}
          {listState === "error" && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-xs text-red-700">{t("share.listFailed")}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void load()}>{t("share.retry")}</Button>
            </div>
          )}
          {listState === "ready" && links.length === 0 && (
            <p className="text-xs text-neutral-600">{t("share.none")}</p>
          )}
          {links.length > 0 && (
            <ul className="space-y-1.5">
              {links.map((link) => (
                <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-xs">
                  <span className="min-w-0">
                    {t("share.expires", { date: date(link.expires_at) })} · {link.include_answers ? t("share.answersShown") : t("share.answersHidden")}
                  </span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 cursor-pointer text-red-700 hover:bg-red-50" disabled={busy} onClick={() => void revoke(link.id)}>
                    <Trash2 className="size-3.5" aria-hidden="true" />{t("share.revoke")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
