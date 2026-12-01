"use client";

import { buildChapterPaths } from "@/lib/chapter-tree";

import { useTranslations } from "next-intl";
import axios from "axios";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useRouter } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ENDPOINTS } from "@/constants/endpoints";
import apiClient from "@/lib/api-client";
import { ICON_TONE, iconAriaProps, useIconLabels } from "@/lib/icon-button";
import { IconTooltip } from "@/components/ui/icon-tooltip";
import {
  ImportQuestionData,
  ImportQuestionOption,
  QuestionImportItem,
  QuestionImportRecord,
  QuestionImportSourceType,
} from "@/types/question-import";

type ChapterOption = {
  id: string;
  name: string;
  topic_id: string;
  parent_id?: string | null;
};

type TopicOption = {
  id: string;
  name: string;
};

type Props = {
  topics: TopicOption[];
  defaultTopicId?: string;
  defaultChapterId?: string;
};

/** `chapterId` is an existing chapter, or NEW_CHAPTER to use `chapterName`. */
type EditForm = ImportQuestionData & { chapterId: string; chapterName: string };

const FROM_FILE = "__FROM_FILE__";
const NEW_CHAPTER = "__NEW_CHAPTER__";
const PATH_SEPARATOR = " > ";
const CHAPTER_PAGE_SIZE = 100;

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const optionKeys = ["A", "B", "C", "D", "E", "F"];

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    return Array.isArray(message) ? message.join(", ") : message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

/** Uploads, reviews and commits an Office file into the question bank. */
export function QuestionImportWorkspace({
  topics,
  defaultTopicId,
  defaultChapterId,
}: Props) {
  const router = useRouter();
  const t = useTranslations("shared.questionImport");
  const iconLabels = useIconLabels();
  const statusLabels: Record<QuestionImportRecord["status"], string> = {
    UPLOADING: t("statusUploading"),
    QUEUED: t("statusQueued"),
    PARSING: t("statusParsing"),
    REVIEW_REQUIRED: t("statusReviewRequired"),
    COMMITTING: t("statusCommitting"),
    COMPLETED: t("statusCompleted"),
    FAILED: t("statusFailed"),
    CANCELLED: t("statusCancelled"),
  };
  const [file, setFile] = useState<File | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState(defaultTopicId ?? "");
  const [chapters, setChapters] = useState<ChapterOption[]>([]);
  const [isLoadingChapters, setIsLoadingChapters] = useState(false);
  const [chapterId, setChapterId] = useState(defaultChapterId ?? FROM_FILE);
  const [questionImport, setQuestionImport] =
    useState<QuestionImportRecord | null>(null);
  const [items, setItems] = useState<QuestionImportItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const busyRef = useRef(false);
  const [itemsState, setItemsState] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  // Bumped when a status poll fails so the polling effect schedules a retry.
  const [pollTick, setPollTick] = useState(0);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);

  const activeTopicId = selectedTopicId;
  const chapterPaths = useMemo(() => buildChapterPaths(chapters), [chapters]);
  const sortedChapters = useMemo(
    () =>
      [...chapters].sort((a, b) =>
        (chapterPaths.get(a.id) ?? "").localeCompare(
          chapterPaths.get(b.id) ?? "",
          "vi",
        ),
      ),
    [chapterPaths, chapters],
  );

  const validItems = useMemo(
    () => items.filter((item) => item.status === "VALID"),
    [items],
  );

  useEffect(() => {
    setChapters([]);
    if (!activeTopicId) {
      setIsLoadingChapters(false);
      return;
    }
    let cancelled = false;
    setIsLoadingChapters(true);
    // The API caps `limit` at 100, so fetch every page before building
    // paths — a missing parent would break the "Parent > Child" labels.
    const fetchPage = (page: number) =>
      apiClient.get<{ data: ChapterOption[]; total: number }>(
        ENDPOINTS.CHAPTERS.BASE,
        {
          params: {
            page,
            limit: CHAPTER_PAGE_SIZE,
            topic_id: activeTopicId,
          },
        },
      );
    (async () => {
      try {
        const first = await fetchPage(1);
        const pages = Math.ceil((first.data.total ?? 0) / CHAPTER_PAGE_SIZE);
        const rest = await Promise.all(
          Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
            fetchPage(index + 2),
          ),
        );
        if (!cancelled) {
          setChapters(
            [first, ...rest].flatMap((response) => response.data.data ?? []),
          );
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error, t("unableToLoadChapterList")));
        }
      } finally {
        if (!cancelled) setIsLoadingChapters(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTopicId, t]);

  useEffect(() => {
    if (!questionImport) return;
    if (!["QUEUED", "PARSING", "COMMITTING"].includes(questionImport.status)) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiClient.get<QuestionImportRecord>(
          ENDPOINTS.QUESTION_IMPORTS.DETAIL(questionImport.id),
        );
        if (!cancelled) setQuestionImport(response.data);
      } catch (error) {
        if (!cancelled) {
          // Fixed id: repeated failures update one toast instead of stacking.
          toast.error(
            getErrorMessage(error, t("unableToUpdateImportStatus")),
            { id: "question-import-poll-error" },
          );
          setPollTick((tick) => tick + 1);
        }
      }
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [questionImport, pollTick, t]);

  const loadItems = useCallback(async (importId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsBusy(true);
    setItemsState("loading");
    try {
      const first = await apiClient.get<{
        data: QuestionImportItem[];
        total: number;
      }>(ENDPOINTS.QUESTION_IMPORTS.ITEMS(importId), {
        params: { page: 1, limit: 100 },
      });
      const pages = Math.ceil(first.data.total / 100);
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
          apiClient.get<{ data: QuestionImportItem[] }>(
            ENDPOINTS.QUESTION_IMPORTS.ITEMS(importId),
            { params: { page: index + 2, limit: 100 } },
          ),
        ),
      );
      const loaded = [
        first.data.data,
        ...rest.map((page) => page.data.data),
      ].flat();
      setItems(loaded);
      setSelectedIds(
        new Set(
          loaded
            .filter((item) => item.status === "VALID")
            .map((item) => item.id),
        ),
      );
      setItemsState("loaded");
    } catch (error) {
      setItemsState("error");
      toast.error(getErrorMessage(error, t("unableToDownloadReviewData")));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  }, [t]);

  useEffect(() => {
    if (questionImport?.status === "REVIEW_REQUIRED" && itemsState === "idle" && !isBusy) {
      void loadItems(questionImport.id);
    }
  }, [isBusy, itemsState, loadItems, questionImport?.id, questionImport?.status]);

  const handleUpload = async () => {
    if (busyRef.current) return;
    if (!activeTopicId || !file) {
      toast.error(t("pleaseSelectFileAndTopic"));
      return;
    }
    if (file.size === 0) {
      toast.error(t("emptyFile"));
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error(t("importFilesMustNotExceed20"));
      return;
    }
    const extension = file.name.toLowerCase().split(".").pop();
    const sourceType: QuestionImportSourceType | null =
      extension === "docx" ? "DOCX" : extension === "xlsx" ? "XLSX" : null;
    if (!sourceType) {
      toast.error(t("onlyDocxAndXlsxTemplatesAre"));
      return;
    }
    const mimeType =
      sourceType === "DOCX"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    busyRef.current = true;
    setIsBusy(true);
    setItemsState("idle");
    setItems([]);
    setSelectedIds(new Set());
    let createdImportId: string | null = null;
    let uploadFinished = false;
    try {
      const created = await apiClient.post<{
        import: QuestionImportRecord;
        upload_url: string;
      }>(ENDPOINTS.QUESTION_IMPORTS.BASE, {
        topic_id: activeTopicId,
        ...(chapterId !== FROM_FILE && { default_chapter_id: chapterId }),
        source_type: sourceType,
        file_name: file.name,
        mime_type: mimeType,
        size: file.size,
      });
      createdImportId = created.data.import.id;
      setQuestionImport(created.data.import);
      await axios.put(created.data.upload_url, file, {
        headers: { "Content-Type": mimeType },
        timeout: 120_000,
        withCredentials: false,
      });
      uploadFinished = true;
      const completed = await apiClient.post<{
        status: QuestionImportRecord["status"];
      }>(ENDPOINTS.QUESTION_IMPORTS.COMPLETE(created.data.import.id));
      setQuestionImport({
        ...created.data.import,
        status: completed.data.status,
      });
    } catch (error) {
      if (createdImportId && !uploadFinished) {
        // The import row exists server-side; cancel it so a failed upload
        // does not leave an orphan until it expires. A cleanup failure must
        // not mask the original error below.
        try {
          await apiClient.delete(
            ENDPOINTS.QUESTION_IMPORTS.DETAIL(createdImportId),
          );
        } catch {
          // The server-side expiry job removes it eventually.
        }
      }
      if (!uploadFinished) setQuestionImport(null);
      else if (createdImportId) {
        try {
          const current = await apiClient.get<QuestionImportRecord>(ENDPOINTS.QUESTION_IMPORTS.DETAIL(createdImportId));
          setQuestionImport(current.data);
        } catch {
          // Preserve the uploaded import even if status recovery is unavailable.
        }
      }
      toast.error(getErrorMessage(error, t("unableToLoadAndProcessImport")));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const handleRetryComplete = async () => {
    if (!questionImport || questionImport.status !== "UPLOADING" || busyRef.current) return;
    busyRef.current = true;
    setIsBusy(true);
    try {
      const response = await apiClient.post<{ status: QuestionImportRecord["status"] }>(
        ENDPOINTS.QUESTION_IMPORTS.COMPLETE(questionImport.id),
      );
      setQuestionImport({ ...questionImport, status: response.data.status });
    } catch (error) {
      // COMPLETE may have succeeded before its response was lost. Keep the import for retry.
      try {
        const current = await apiClient.get<QuestionImportRecord>(
          ENDPOINTS.QUESTION_IMPORTS.DETAIL(questionImport.id),
        );
        setQuestionImport(current.data);
      } catch {
        // Retain the last known state when recovery is unavailable.
      }
      toast.error(getErrorMessage(error, t("unableToLoadAndProcessImport")));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const startEditing = (item: QuestionImportItem) => {
    const baseOptions = item.data.options.length
      ? item.data.options
      : optionKeys
          .slice(0, 2)
          .map((key) => ({ key, text: "", isCorrect: false }));
    const pendingPath = item.data.chapterPath?.join(PATH_SEPARATOR) ?? "";
    setEditingItemId(item.id);
    setEditForm({
      ...item.data,
      chapterId: pendingPath
        ? NEW_CHAPTER
        : (item.chapter_id ?? (chapterId === FROM_FILE ? "" : chapterId)),
      chapterName: pendingPath,
      options: baseOptions.map((option) => ({ ...option })),
    });
  };

  /** Label for the chapter a review row will land in. */
  const renderItemChapter = (item: QuestionImportItem) => {
    if (item.data.chapterPath?.length) {
      return (
        <div className="space-y-1">
          <Badge className="bg-amber-100 text-amber-800">{t("createNew")}</Badge>
          <div className="text-xs">
            {item.data.chapterPath.join(PATH_SEPARATOR)}
          </div>
        </div>
      );
    }
    if (item.chapter_id) {
      return (
        chapterPaths.get(item.chapter_id) ?? item.chapter?.name ?? "Chapter"
      );
    }
    return <span className="text-gray-500">{t("notDetermined")}</span>;
  };

  const updateOption = (
    index: number,
    patch: Partial<ImportQuestionOption>,
  ) => {
    setEditForm((current) => {
      if (!current) return current;
      return {
        ...current,
        options: current.options.map((option, optionIndex) =>
          optionIndex === index ? { ...option, ...patch } : option,
        ),
      };
    });
  };

  const saveItem = async () => {
    if (!questionImport || !editingItemId || !editForm || busyRef.current) return;
    busyRef.current = true;
    setIsBusy(true);
    try {
      const response = await apiClient.patch<QuestionImportItem>(
        ENDPOINTS.QUESTION_IMPORTS.ITEM(questionImport.id, editingItemId),
        {
          ...(editForm.chapterId === NEW_CHAPTER
            ? editForm.chapterName.trim() && {
                chapter_name: editForm.chapterName.trim(),
              }
            : editForm.chapterId && { chapter_id: editForm.chapterId }),
          question_text: editForm.questionText,
          question_type: editForm.questionType,
          question_format: editForm.questionFormat,
          options: editForm.options.filter((option) => option.text.trim()),
          correct_answer: editForm.correctAnswer ?? undefined,
        },
      );
      setItems((current) =>
        current.map((item) =>
          item.id === editingItemId
            ? { ...response.data, assets: item.assets }
            : item,
        ),
      );
      setSelectedIds((current) => {
        const next = new Set(current);
        if (response.data.status === "VALID") next.add(response.data.id);
        else next.delete(response.data.id);
        return next;
      });
      setEditingItemId(null);
      setEditForm(null);
      toast.success(t("checkedTheImportLineAgain"));
    } catch (error) {
      toast.error(getErrorMessage(error, t("unableToUpdateImportLine")));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!questionImport || selectedIds.size === 0 || editingItemId || busyRef.current) return;
    busyRef.current = true;
    setIsBusy(true);
    try {
      const response = await apiClient.post<QuestionImportRecord>(
        ENDPOINTS.QUESTION_IMPORTS.COMMIT(questionImport.id),
        { item_ids: [...selectedIds], duplicate_policy: "SKIP" },
      );
      setQuestionImport(response.data);
      toast.success(t("importedQuestionsIntoTheBank"));
    } catch (error) {
      try {
        const current = await apiClient.get<QuestionImportRecord>(
          ENDPOINTS.QUESTION_IMPORTS.DETAIL(questionImport.id),
        );
        setQuestionImport(current.data);
      } catch {
        // Keep this import for recovery after an ambiguous commit response.
      }
      toast.error(getErrorMessage(error, t("unableToCompleteImport")));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const handleCancel = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsBusy(true);
    if (
      questionImport &&
      !["COMPLETED", "CANCELLED"].includes(questionImport.status)
    ) {
      try {
        await apiClient.delete(
          ENDPOINTS.QUESTION_IMPORTS.DETAIL(questionImport.id),
        );
      } catch {
        // Leaving must remain possible if cleanup cannot finish.
      }
    }
    reset();
    router.push("/lecturer/questions");
  };

  const reset = () => {
    setFile(null);
    setSelectedTopicId(defaultTopicId ?? "");
    setChapterId(defaultChapterId ?? FROM_FILE);
    setQuestionImport(null);
    setItems([]);
    setSelectedIds(new Set());
    setEditingItemId(null);
    setEditForm(null);
    setItemsState("idle");
    busyRef.current = false;
    setIsBusy(false);
  };

  return (
    <div className="min-w-0 space-y-4">
      <Button variant="ghost" onClick={() => void handleCancel()} disabled={isBusy} className="gap-2 px-0 text-neutral-600 hover:bg-transparent hover:text-brand-link">
        <ArrowLeft className="h-4 w-4" />{t("backToBank")}
      </Button>
      <section className="min-w-0 rounded-xl border border-neutral-200 bg-card shadow-sm" aria-label={t("importQuestionBank")}>
      <div className="space-y-6 p-4 sm:p-6">
        {!questionImport && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800">
                <Link href="/lecturer/questions/import/templates/word" target="_blank" rel="noopener noreferrer" aria-label={t("wordTemplateNewTab")}>
                  <FileText className="mr-2 h-4 w-4" />
                  {t("wordTemplate")}
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800">
                <Link href="/lecturer/questions/import/templates/excel" target="_blank" rel="noopener noreferrer" aria-label={t("excelTemplateNewTab")}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  {t("excelTemplate")}
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>

              <div className="space-y-2">
                <Label htmlFor="question-import-topic">{t("topic")}</Label>
                <Select
                  value={selectedTopicId}
                  disabled={isBusy}
                  onValueChange={(value) => {
                    setChapters([]);
                    setSelectedTopicId(value);
                    setChapterId(FROM_FILE);
                  }}
                >
                  <SelectTrigger id="question-import-topic" className="w-full border-gray-300 bg-card">
                    <SelectValue placeholder={t("selectTopicToReceiveQuestions")} />
                  </SelectTrigger>
                  <SelectContent className="border-gray-300 bg-card">
                    {(topics ?? []).map((topic) => (
                      <SelectItem key={topic.id} value={topic.id}>
                        {topic.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="question-import-file">
                  {t("fileDocxOrXlsx")}</Label>
                <Input
                  id="question-import-file"
                  type="file"
                  accept=".docx,.xlsx"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="border-gray-300 bg-card"
                />
                <p className="text-xs text-gray-500">
                  {t("maximum20MbSupportsEmbeddedImages")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="question-import-chapter">{t("defaultChapter")}</Label>
                <Select
                  value={chapterId}
                  onValueChange={setChapterId}
                  disabled={!activeTopicId || isLoadingChapters || isBusy}
                >
                  <SelectTrigger id="question-import-chapter" className="w-full border-gray-300 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-gray-300 bg-card">
                    <SelectItem value={FROM_FILE}>
                      {t("notUsedOnlyReadsChapterColumn")}</SelectItem>
                    {sortedChapters.map((chapter) => (
                      <SelectItem key={chapter.id} value={chapter.id}>
                        {chapterPaths.get(chapter.id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  {t("usedForLinesThatLeaveThe")}</p>
              </div>
            </div>

            <div className="rounded-md border border-blue-100 bg-blue-50 p-3 text-xs leading-relaxed text-gray-700">
              {t("chapterGuidance")}
            </div>
          </div>
        )}

        {questionImport && questionImport.status !== "REVIEW_REQUIRED" && (
          <div className="flex min-h-44 flex-col items-center justify-center gap-3 py-8 text-center">
            {questionImport.status === "FAILED" ? (
              <AlertCircle className="h-10 w-10 text-danger-foreground" />
            ) : questionImport.status === "UPLOADING" && !isBusy ? (
              <Upload className="h-10 w-10 text-brand-link" />
            ) : questionImport.status === "COMPLETED" ? (
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            ) : (
              <Loader2 className="h-10 w-10 animate-spin text-brand-link" />
            )}
            <div className="font-medium">
              {statusLabels[questionImport.status]}
            </div>
            {questionImport.error_message && (
              <p className="max-w-2xl text-sm text-red-700">
                {questionImport.error_message}
              </p>
            )}
            {questionImport.status === "UPLOADING" && (
              <>
                {!isBusy && <p className="text-sm text-gray-600">{t("retryCompleteHint")}</p>}
                <Button disabled={isBusy} onClick={() => void handleRetryComplete()}>
                  {t("retryComplete")}
                </Button>
              </>
            )}
            {questionImport.status === "COMPLETED" && (
              <p className="text-sm text-gray-600">
                {t("importSummary", { created: questionImport.committed_items, skipped: questionImport.skipped_items })}
              </p>
            )}
          </div>
        )}

        {questionImport?.status === "REVIEW_REQUIRED" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline">{t("totalCount", { count: questionImport.total_items })}</Badge>
              <Badge className="bg-emerald-100 text-emerald-800">
                {t("validCount", { count: validItems.length })}
              </Badge>
              <Badge className="bg-red-100 text-red-800">
                {t("invalidCount", { count: items.filter((item) => item.status === "INVALID").length })}
              </Badge>
              <span className="ml-auto text-gray-600">
                {t("selectedCount", { count: selectedIds.size })}
              </span>
            </div>

            {itemsState === "error" && (
              <div role="alert" className="space-y-2 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <p>{t("unableToDownloadReviewData")}</p>
                <Button variant="outline" onClick={() => void loadItems(questionImport.id)} disabled={isBusy}>{t("retryLoading")}</Button>
              </div>
            )}
            {(itemsState === "idle" || itemsState === "loading") && (
              <p role="status" className="flex items-center gap-2 text-sm text-neutral-600"><Loader2 className="h-4 w-4 animate-spin" />{t("loadingReview")}</p>
            )}
            <div className="max-h-[60vh] overflow-auto rounded-md border border-gray-300">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        aria-label={t("selectAllValid")}
                        disabled={isBusy}
                        checked={
                          validItems.length > 0 &&
                          validItems.every((item) => selectedIds.has(item.id))
                        }
                        onCheckedChange={(checked) =>
                          setSelectedIds(
                            checked
                              ? new Set(validItems.map((item) => item.id))
                              : new Set(),
                          )
                        }
                      />
                    </TableHead>
                    <TableHead className="w-20">{t("current")}</TableHead>
                    <TableHead>{t("content")}</TableHead>
                    <TableHead className="w-40">{t("chapter")}</TableHead>
                    <TableHead className="w-28">{t("image")}</TableHead>
                    <TableHead className="w-56">{t("check")}</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Checkbox
                          aria-label={t("selectRow", { row: item.source_index })}
                          disabled={item.status !== "VALID" || isBusy}
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={(checked) =>
                            setSelectedIds((current) => {
                              const next = new Set(current);
                              if (checked) next.add(item.id);
                              else next.delete(item.id);
                              return next;
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>{item.source_index}</TableCell>
                      <TableCell>
                        <div className="max-w-xl truncate font-medium">
                          {item.data.questionText || t("noContentYet")}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {item.data.questionType} · {item.data.questionFormat}
                        </div>
                      </TableCell>
                      <TableCell>{renderItemChapter(item)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {item.assets.map((asset) =>
                            asset.view_url ? (
                              <Image
                                key={asset.id}
                                src={asset.view_url}
                                alt={asset.name}
                                width={40}
                                height={40}
                                unoptimized
                                className="h-10 w-10 rounded border object-cover"
                              />
                            ) : (
                              <ImageIcon
                                key={asset.id}
                                className="h-5 w-5 text-gray-500"
                              />
                            ),
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.errors.length ? (
                          <ul className="space-y-1 text-xs text-red-700">
                            {item.errors.map((error) => (
                              <li key={error}>{error}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-emerald-700">
                            {t("valid")}</span>
                        )}
                        {item.warnings.map((warning) => (
                          <div
                            key={warning}
                            className="mt-1 text-xs text-amber-700"
                          >
                            {warning}
                          </div>
                        ))}
                      </TableCell>
                      <TableCell>
                        <IconTooltip label={iconLabels.edit} wrapDisabled={isBusy}>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isBusy}
                          className={ICON_TONE.primary}
                          {...iconAriaProps(iconLabels.edit)}
                          onClick={() => startEditing(item)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        </IconTooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {editingItemId && editForm && (
              <fieldset disabled={isBusy} className="min-w-0 space-y-4 border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t("editImportLine")}</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingItemId(null);
                      setEditForm(null);
                    }}
                  >
                    {t("close")}</Button>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2 md:col-span-3">
                    <Label htmlFor="import-question-content">{t("questionContent")}</Label>
                    <Textarea
                      id="import-question-content"
                      value={editForm.questionText}
                      onChange={(event) =>
                        setEditForm({
                          ...editForm,
                          questionText: event.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("chapter")}</Label>
                    <Select
                      value={editForm.chapterId}
                      onValueChange={(value) =>
                        setEditForm({ ...editForm, chapterId: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("selectChapter")} />
                      </SelectTrigger>
                      <SelectContent className="bg-card">
                        <SelectItem value={NEW_CHAPTER}>
                          {t("enterTheNewChapterName")}</SelectItem>
                        {sortedChapters.map((chapter) => (
                          <SelectItem key={chapter.id} value={chapter.id}>
                            {chapterPaths.get(chapter.id)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editForm.chapterId === NEW_CHAPTER && (
                      <Input
                        value={editForm.chapterName}
                        placeholder={t("chapter1Functions2")}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            chapterName: event.target.value,
                          })
                        }
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>{t("questionType")}</Label>
                    <Select
                      value={editForm.questionType}
                      onValueChange={(value) =>
                        setEditForm({
                          ...editForm,
                          questionType: value as EditForm["questionType"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card">
                        <SelectItem value="SINGLE_CHOICE">
                          {t("oneAnswer")}</SelectItem>
                        <SelectItem value="MULTIPLE_CHOICE">
                          {t("manyAnswers")}</SelectItem>
                        <SelectItem value="ESSAY">{t("essay")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("format")}</Label>
                    <Select
                      value={editForm.questionFormat}
                      onValueChange={(value) =>
                        setEditForm({
                          ...editForm,
                          questionFormat: value as EditForm["questionFormat"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card">
                        <SelectItem value="KNOWLEDGE">{t("recognize")}</SelectItem>
                        <SelectItem value="UNDERSTANDING">
                          {t("understanding")}</SelectItem>
                        <SelectItem value="APPLYING">{t("manipulate")}</SelectItem>
                        <SelectItem value="ADVANCED">{t("highlyApplicable")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {editForm.questionType === "ESSAY" ? (
                  <div className="space-y-2">
                    <Label htmlFor="import-essay-answer">{t("essayAnswers")}</Label>
                    <Textarea
                      id="import-essay-answer"
                      value={editForm.correctAnswer ?? ""}
                      onChange={(event) =>
                        setEditForm({
                          ...editForm,
                          correctAnswer: event.target.value,
                        })
                      }
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>{t("chooseAndAnswerCorrectly")}</Label>
                    {editForm.options.map((option, index) => (
                      <div
                        key={`${option.key}-${index}`}
                        className="flex items-center gap-2"
                      >
                        <Checkbox
                          aria-label={t("correctOptionLabel", { key: option.key })}
                          checked={option.isCorrect}
                          onCheckedChange={(checked) =>
                            updateOption(index, { isCorrect: Boolean(checked) })
                          }
                        />
                        <span className="w-5 text-sm font-medium">
                          {option.key}
                        </span>
                        <Textarea
                          aria-label={t("optionLabel", { key: option.key })}
                          value={option.text}
                          onChange={(event) =>
                            updateOption(index, { text: event.target.value })
                          }
                        />
                        <IconTooltip label={iconLabels.delete} wrapDisabled={editForm.options.length <= 2 || isBusy}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={ICON_TONE.danger}
                          {...iconAriaProps(iconLabels.delete)}
                          disabled={editForm.options.length <= 2}
                          onClick={() =>
                            setEditForm({
                              ...editForm,
                              options: editForm.options
                                .filter(
                                  (_, optionIndex) => optionIndex !== index,
                                )
                                .map((item, optionIndex) => ({
                                  ...item,
                                  key: optionKeys[optionIndex],
                                })),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        </IconTooltip>
                      </div>
                    ))}
                    {editForm.options.length < optionKeys.length && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditForm({
                            ...editForm,
                            options: [
                              ...editForm.options,
                              {
                                key: optionKeys.find((key) => !editForm.options.some((option) => option.key === key)) ?? "",
                                text: "",
                                isCorrect: false,
                              },
                            ],
                          })
                        }
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t("moreOptions")}</Button>
                    )}
                  </div>
                )}
                <div className="flex justify-end">
                  <Button onClick={saveItem} disabled={isBusy}>
                    {t("saveAndCheckAgain")}</Button>
                </div>
              </fieldset>
            )}
          </div>
        )}

        </div>
      <div className="flex flex-col-reverse gap-2 border-t border-neutral-200 bg-neutral-50/70 p-4 sm:flex-row sm:justify-end sm:px-6">
          <Button
            variant="outline"
            onClick={() => void handleCancel()}
            disabled={isBusy}
          >
            {questionImport?.status === "COMPLETED" ? t("close") : t("cancel")}
          </Button>
          {!questionImport && (
            <Button
              onClick={handleUpload}
              disabled={isBusy || !file || !activeTopicId}
            >
              {isBusy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {t("uploadAndCheck")}</Button>
          )}
          {questionImport?.status === "REVIEW_REQUIRED" && (
            <Button
              onClick={handleCommit}
              disabled={
                isBusy || selectedIds.size === 0 || Boolean(editingItemId)
              }
            >
              {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("importQuestionCount", { count: selectedIds.size })}</Button>
          )}
          {questionImport?.status === "FAILED" && (
            <Button onClick={reset}>{t("selectAnotherFile")}</Button>
          )}
        </div>
      </section>
    </div>
  );
}
