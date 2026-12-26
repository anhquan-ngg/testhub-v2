"use client";

import { useTranslations } from "next-intl";
import { useEnumLabels } from "@/i18n/useEnumLabels";
import apiClient from "@/lib/api-client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import { useS3 } from "@/hooks/useS3";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
  FileText,
  Printer,
  User,
  Mail,
  GraduationCap,
} from "lucide-react";
import { MathRenderer } from "@/components/MathRenderer";
import {
  calculateScorePerQuestion,
  calculateTotalQuesions,
  parseOptions,
} from "@/lib/exam-utils";
import { toast } from "sonner";
import { ENDPOINTS } from "@/constants/endpoints";
import type { QuestionOption } from "@/types/question";
import type { ReportSubmission } from "@/types/submission-report";
import { ratingClass } from "@/lib/exam-style";
import { questionTypeClass } from "@/lib/regrading";

// Helper function to calculate time taken
function calculateTimeTaken(
  startTime: string | null,
  endTime: string | null,
): { hours: number; minutes: number } | null {
  if (!startTime || !endTime) return null;
  const start = new Date(startTime);
  const end = new Date(endTime);
  const diffMs = end.getTime() - start.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMins / 60);
  const minutes = diffMins % 60;
  return { hours, minutes };
}

export default function AdminResultDetailPage() {
  const t = useTranslations("admin.submissionReport");
  const enumLabels = useEnumLabels();
  const params = useParams();
  const id = params.submissionId as string;
  const router = useRouter();

  const [isPrinting, setIsPrinting] = useState(false);
  const { getViewUrl } = useS3("questions-images");
  const [resolvedImages, setResolvedImages] = useState<Record<string, string>>(
    {},
  );
  const [submission, setSubmission] = useState<ReportSubmission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const fetchSubmission = async () => {
      setIsLoading(true);
      try {
        const response = await apiClient.get(ENDPOINTS.SUBMISSIONS.DETAIL(id));
        setSubmission(response.data);
        setError(null);
      } catch (err) {
        setError(err);
        console.log(err);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      void fetchSubmission();
    }
  }, [id]);

  useEffect(() => {
    const resolveImages = async () => {
      if (!submission?.questions) return;

      const newResolvedImages: Record<string, string> = {};
      await Promise.all(
        submission.questions.map(async (sq) => {
          const imageUrl = sq.question.image_url;
          if (imageUrl) {
            if (imageUrl.startsWith("http")) {
              newResolvedImages[sq.question.id] = imageUrl;
            } else {
              try {
                const url = await getViewUrl(imageUrl);
                if (url) newResolvedImages[sq.question.id] = url;
              } catch (e) {
                console.error("Error resolving image:", e);
              }
            }
          }
        }),
      );
      setResolvedImages(newResolvedImages);
    };

    if (submission) {
      resolveImages();
    }
  }, [submission, getViewUrl]);

  const handlePrint = async () => {
    try {
      setIsPrinting(true);
      const response = await apiClient.get(`/submission/${id}/pdf`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `Ketqua_${submission?.student?.full_name?.replace(
        /\s+/g,
        "_",
      )}_${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Print error:", err);
      toast.error(t("anErrorOccurredWhileCreatingA"));
    } finally {
      setIsPrinting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center bg-card rounded-lg border border-gray-300">
        <p className="text-gray-600">{t("loading")}</p>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="p-8 text-center bg-card rounded-lg border border-gray-300">
        <p className="text-danger-foreground text-lg">{t("thisSubmissionWasNotFound")}</p>
        <Button onClick={() => router.back()} className="mt-4">
          {t("comeBack")}</Button>
      </div>
    );
  }

  const duration = calculateTimeTaken(
    submission.start_time,
    submission.end_time,
  );
  const timeTaken = duration
    ? duration.hours > 0
      ? t("hoursMinutes", duration)
      : t("minutes", duration)
    : "N/A";

  return (
    <div className="space-y-6 max-w-5xl mx-auto print:p-0">
      {/* Action Buttons */}
      <div className="flex items-center justify-between no-print">
        <Button
          onClick={() => router.back()}
          variant="outline"
          className="flex items-center gap-2 bg-card border-gray-300 hover:cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("returnToReport")}</Button>
        <Button
          onClick={handlePrint}
          disabled={isPrinting}
          className=" flex items-center gap-2 bg-brand-action hover:bg-brand-hover text-white border-none hover:cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          {isPrinting ? t("preparingPrint") : t("printDetailedResults")}
        </Button>
      </div>

      {/* Student & Exam Info Header */}
      <Card className="overflow-hidden border-gray-300 bg-card shadow-sm">
        <div className="bg-brand-action p-6 text-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <User className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">
                    {submission.student?.full_name}
                  </h2>
                  <div className="flex items-center gap-2 text-on-brand-muted text-sm">
                    <Mail className="w-3.5 h-3.5" />
                    {submission.student?.email}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg border border-white/20">
                  <FileText className="w-4 h-4 text-on-brand-muted" />
                  <span className="text-sm">
                    {t("exam")}{" "}
                    <span className="font-semibold text-white">
                      {submission.exam.title}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg border border-white/20">
                  <GraduationCap className="w-4 h-4 text-on-brand-muted" />
                  <span className="text-sm">
                    {t("rating")}{" "}
                    <Badge
                      variant="outline"
                      className={`${ratingClass(submission.rating)} ml-1`}
                    >
                      {submission.rating || "N/A"}
                    </Badge>
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white/10 p-6 rounded-2xl border border-white/20 text-center min-w-[140px]">
              <div className="text-on-brand-muted text-sm font-medium mb-1 uppercase tracking-wider">
                {t("totalScore")}</div>
              <div className="text-5xl font-black">
                {submission.total_score !== null
                  ? Number(submission.total_score).toFixed(2)
                  : "0.00"}
              </div>
            </div>
          </div>
        </div>

        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <Clock className="w-5 h-5 text-sky-600" />
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-tight">
                  {t("timeToDoHomework")}</p>
                <p className="font-semibold text-gray-900">{timeTaken}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-tight">
                  {t("status")}</p>
                <p className="font-semibold text-gray-900">
                  {submission.status === "COMPLETED"
                    ? t("complete")
                    : submission.status || "N/A"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <FileText className="w-5 h-5 text-violet-600" />
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-tight">
                  {t("numberOfQuestions")}</p>
                <p className="font-semibold text-gray-900">
                  {calculateTotalQuesions(submission)}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Questions Detail */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <CheckCircle className="w-5 h-5 text-brand-link" />
            {t("detailedAnswer")}</h2>
        </div>

        {submission.questions?.map((sq, index) => {
          const questionOptions = parseOptions(
            sq.question.options,
          ) as QuestionOption[];
          const studentOptions = parseOptions(sq.options) as QuestionOption[];

          return (
            <Card
              key={sq.id}
              className={`border shadow-sm ${
                sq.is_correct
                  ? "border-emerald-200 bg-emerald-50/60"
                  : "border-red-200 bg-red-50/60"
              }`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900 text-lg">
                      {t("questionNumber", { number: index + 1 })}
                    </span>
                    <Badge
                      variant="outline"
                      className={questionTypeClass(sq.question.question_type)}
                    >
                      {enumLabels.questionType(sq.question.question_type)}
                    </Badge>
                    {sq.is_correct ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        <CheckCircle className="w-3.5 h-3.5 mr-1" />
                        {t("correct")}</Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-red-200 bg-red-50 text-red-700"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        {t("incorrect")}
                      </Badge>
                    )}
                  </div>
                  <div className="bg-card px-3 py-1 rounded-full border border-gray-300 shadow-sm">
                    <span className="text-sm font-bold text-gray-700">
                      {(
                        calculateScorePerQuestion(submission) * Number(sq.score)
                      ).toFixed(2)}{" "}
                      {t("point")}</span>
                  </div>
                </div>
                <div className="text-gray-800 leading-relaxed font-medium mb-4 text-lg">
                  <MathRenderer content={sq.question.question_text} />
                </div>
                {sq.question.image_url && (
                  <div className="mb-6 flex justify-center w-full">
                    <div className="bg-card rounded-2xl border border-gray-100 p-3 shadow-sm max-w-fit flex justify-center">
                      <Image
                        src={
                          resolvedImages[sq.question.id] ||
                          sq.question.image_url
                        }
                        alt={t("questionIllustration")}
                        width={640}
                        height={350}
                        unoptimized
                        loading="eager"
                        className="h-auto w-auto max-w-full max-h-[350px] object-contain rounded-xl"
                      />
                    </div>
                  </div>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                {sq.question.question_type === "ESSAY" ? (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-4 shadow-sm">
                      <p className="mb-2 text-xs font-bold uppercase text-sky-700">
                        {t("studentAnswers")}</p>
                      <p className="text-gray-700 whitespace-pre-wrap">
                        {sq.answer || t("noAnswer")}
                      </p>
                    </div>
                    {sq.question.correct_answer && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                        <p className="mb-2 text-xs font-bold uppercase text-emerald-700">
                          {t("sampleAnswer")}</p>
                        <div className="text-gray-700">
                          <MathRenderer content={sq.question.correct_answer} />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {questionOptions.map((option, optIndex) => {
                      const isStudentChoice = studentOptions.some(
                        (so) =>
                          so.text === option.text && so.isCorrect === true,
                      );
                      const isCorrect = option.isCorrect === true;

                      let borderClass = "border-gray-200";
                      let bgClass = "bg-card";
                      let textColor = "text-gray-700";
                      let checkIcon = null;

                      if (isCorrect) {
                        borderClass = "border-emerald-400";
                        bgClass = "bg-emerald-50";
                        textColor = "text-emerald-900";
                        checkIcon = (
                          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                        );
                      }

                      return (
                        <div
                          key={optIndex}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border-2 shadow-sm transition-all ${borderClass} ${bgClass}`}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {checkIcon}
                            <div
                              className={`flex-1 ${textColor} min-w-0 overflow-hidden`}
                            >
                              <MathRenderer content={option.text} />
                            </div>
                          </div>
                          {isStudentChoice && (
                            <div className="flex-shrink-0">
                              <Badge
                                variant="outline"
                                className="whitespace-nowrap rounded-full border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700"
                              >
                                {t("candidatesChoose")}</Badge>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
            overflow: visible !important;
          }
          aside,
          header {
            display: none !important;
          }
          main {
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            height: auto !important;
          }
          .flex-1 {
            width: 100% !important;
            overflow: visible !important;
          }
          * {
            overflow: visible !important;
          }
        }
      `}</style>
    </div>
  );
}
