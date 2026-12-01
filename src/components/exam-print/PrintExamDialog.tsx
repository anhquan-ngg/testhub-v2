"use client";

import { useTranslations } from "next-intl";
import axios from "axios";
import { FileArchive, Loader2, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ENDPOINTS } from "@/constants/endpoints";
import apiClient from "@/lib/api-client";
import { ICON_TONE, iconLabelProps, useIconLabels } from "@/lib/icon-button";

const VARIANT_COUNTS = [2, 4, 8] as const;
type VariantCount = (typeof VARIANT_COUNTS)[number];

/** Rendering several PDFs server-side is slow; the default 10s is too short. */
const PRINT_TIMEOUT_MS = 180_000;

type PrintableExam = {
  id: string;
  title: string;
};

/** Removes diacritics so the downloaded file name is safe everywhere. */
const toFileSlug = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "exam";

/** With responseType "blob", error bodies arrive as a Blob holding JSON. */
type PrintErrorKey = "errorGeneric" | "errorTimeout" | "errorInsufficientQuestions" | "errorNoQuestions" | "errorForbidden" | "errorNotFound";
async function readErrorMessage(error: unknown, translate: (key: PrintErrorKey) => string): Promise<string> {
  if (!axios.isAxiosError(error)) {
    return translate("errorGeneric");
  }
  if (error.code === "ECONNABORTED") {
    return translate("errorTimeout");
  }

  const status = error.response?.status;
  let message = "";
  const data: unknown = error.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed: unknown = JSON.parse(await data.text());
      if (parsed && typeof parsed === "object" && "message" in parsed) {
        const raw = (parsed as { message: unknown }).message;
        message = Array.isArray(raw) ? raw.join(", ") : String(raw);
      }
    } catch {
      // Non-JSON body: fall through to the status-based message.
    }
  }

  if (status === 400 && message.startsWith("Not enough questions")) {
    return translate("errorInsufficientQuestions");
  }
  if (status === 400 && message.startsWith("No questions available")) {
    return translate("errorNoQuestions");
  }
  if (status === 403) return translate("errorForbidden");
  if (status === 404) return translate("errorNotFound");
  return translate("errorGeneric");
}

/**
 * "In đề" action for the lecturer exam list: lets the lecturer pick how many
 * variants (mã đề) to generate, then downloads a ZIP containing one PDF per
 * variant plus the answer key.
 */
export function PrintExamDialog({ exam }: { exam: PrintableExam }) {
  const t = useTranslations("shared.examPrint");
  const iconLabels = useIconLabels();
  const [open, setOpen] = useState(false);
  const [variantCount, setVariantCount] = useState<VariantCount>(4);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const response = await apiClient.post<Blob>(
        ENDPOINTS.EXAMS.PRINT(exam.id),
        { variant_count: variantCount },
        { responseType: "blob", timeout: PRINT_TIMEOUT_MS },
      );

      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: "application/zip" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `De_thi_${toFileSlug(exam.title)}_${variantCount}_ma_de.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast.success(t("generatedVariants", { count: variantCount }));
      setOpen(false);
    } catch (error) {
      console.error("Print exam error:", error);
      toast.error(await readErrorMessage(error, (key) => t(key)));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isGenerating) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 hover:cursor-pointer ${ICON_TONE.primary}`}
          {...iconLabelProps(iconLabels.printExam)}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-gray-300 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("printExamQuestions")}</DialogTitle>
          <DialogDescription>
            {t("examPrintDescription", { title: exam.title })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label className="text-sm font-medium">{t("numberOfCodes")}</Label>
            <RadioGroup
              value={String(variantCount)}
              onValueChange={(value) =>
                setVariantCount(Number(value) as VariantCount)
              }
              className="grid grid-cols-3 gap-3"
              disabled={isGenerating}
            >
              {VARIANT_COUNTS.map((count) => (
                <Label
                  key={count}
                  htmlFor={`variant-count-${count}`}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-3 hover:cursor-pointer transition-colors ${
                    variantCount === count
                      ? "border-brand-link bg-blue-50 text-brand-link"
                      : "border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <RadioGroupItem
                    id={`variant-count-${count}`}
                    value={String(count)}
                    className="sr-only"
                  />
                  <span className="text-2xl font-bold">{count}</span>
                  <span className="text-xs">{t("code")}</span>
                </Label>
              ))}
            </RadioGroup>
          </div>

          <div className="flex gap-3 rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm text-gray-600">
            <FileArchive className="h-5 w-5 flex-none text-gray-400 mt-0.5" />
            <div className="space-y-1">
              <p>
                {t("archiveContents", { count: variantCount })}
              </p>
              <p>
                {t("theOrderOfQuestionsAndOptions")}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isGenerating}
            className="hover:cursor-pointer"
          >
            {t("cancel")}</Button>
          <Button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="bg-brand-action hover:bg-brand-hover text-white hover:cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {t("creatingTopic")}</>
            ) : (
              <>
                <Printer className="h-4 w-4 mr-2" />
                {t("createAndDownload")}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
