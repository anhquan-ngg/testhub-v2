"use client";

import { useTranslations } from "next-intl";
import apiClient from "@/lib/api-client";
import React from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  ChevronLeft,
  Printer,
  CheckCircle2,
  XCircle,
  CircleDashed,
  Clock,
  User,
  History,
} from "lucide-react";
import { calculateTotalQuesions } from "@/lib/exam-utils";
import { toast } from "sonner";
import { ENDPOINTS } from "@/constants/endpoints";
import type { ReportSubmission } from "@/types/submission-report";
import { ratingClass } from "@/lib/exam-style";
import { ICON_TONE, iconLabelProps, useIconLabels } from "@/lib/icon-button";

type PageResult<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};

export default function AdminExamReportPage() {
  const t = useTranslations("admin.examReport");
  const iconLabels = useIconLabels();
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;
  const [isPrinting, setIsPrinting] = React.useState(false);
  const [exam, setExam] = React.useState<{ title: string } | null>(null);
  const [submissions, setSubmissions] = React.useState<ReportSubmission[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchReportData = async () => {
      setIsLoading(true);
      try {
        const fetchAllSubmissions = async () => {
          const limit = 100;
          let page = 1;
          const allSubmissions: ReportSubmission[] = [];

          while (true) {
            const response = await apiClient.get<PageResult<ReportSubmission>>(
              ENDPOINTS.SUBMISSIONS.BASE,
              {
                params: {
                  page,
                  limit,
                  exam_id: examId,
                  status: "COMPLETED",
                },
              },
            );

            const pageData = response.data.data ?? [];
            allSubmissions.push(...pageData);

            if (pageData.length < limit) {
              break;
            }

            page += 1;
          }

          return allSubmissions;
        };

        const [examResponse, submissionsData] = await Promise.all([
          apiClient.get(ENDPOINTS.EXAMS.DETAIL(examId)),
          fetchAllSubmissions(),
        ]);
        setExam(examResponse.data);
        setSubmissions(submissionsData);
      } catch (error) {
        toast.error(t("anErrorOccurredWhileLoadingReport"));
        console.log(error);
      } finally {
        setIsLoading(false);
      }
    };

    if (examId) {
      void fetchReportData();
    }
  }, [examId, t]);

  const handlePrintReport = async () => {
    try {
      setIsPrinting(true);
      const response = await apiClient.get(
        `/submission/exam/${examId}/report-pdf`,
        {
          responseType: "blob",
        },
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${t("reportFilenamePrefix")}_${exam?.title?.replace(/\s+/g, "_")}_${examId}.pdf`;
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

  const calculateStats = (submission: ReportSubmission) => {
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;

    submission.questions?.forEach((sq) => {
      if (sq.is_correct) {
        correct++;
      } else {
        incorrect++;
      }
    });

    skipped = calculateTotalQuesions(submission) - correct - incorrect;

    return { correct, incorrect, skipped };
  };

  const calculateTimeTaken = (start: string | null, end: string | null) => {
    if (!start || !end) return "N/A";
    const diff = new Date(end).getTime() - new Date(start).getTime();
    const minutes = Math.floor(diff / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    return t("elapsedTime", { minutes, seconds });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-link" />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-2xl font-bold text-neutral-900">{t("noTestFound")}</h2>
        <Button
          onClick={() => router.back()}
          className="mt-4 bg-card border-gray-300"
        >
          {t("comeBack")}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 print:p-0">
      <div className="flex items-center justify-between no-print">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            className="bg-card border-gray-300 hover:cursor-pointer"
            {...iconLabelProps(iconLabels.back)}
          >
            <ChevronLeft className="h-4 w-4 text-gray-700" aria-hidden="true" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">
              {t("reportResultsAdmin")}</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {t("examSummary", { title: exam.title, count: submissions?.length || 0 })}
            </p>
          </div>
        </div>
        <Button
          onClick={handlePrintReport}
          disabled={isPrinting}
          className="flex items-center gap-2 bg-brand-action hover:bg-brand-hover hover:cursor-pointer text-white"
        >
          <Printer className="h-4 w-4" />
          {isPrinting ? t("preparing") : t("printReport")}
        </Button>
      </div>

      <Card className="overflow-hidden border-gray-300 bg-card shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
              <History className="h-5 w-5 text-brand-link" />
              {t("listOfExamResults")}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-gray-300 bg-card">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-300 bg-gray-50">
                <TableHead>{t("fullName")}</TableHead>
                <TableHead>{t("point")}</TableHead>
                <TableHead>{t("time")}</TableHead>
                <TableHead>{t("rating")}</TableHead>
                <TableHead className="text-emerald-700">
                  <div className="flex items-center justify-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> {t("correct")}</div>
                </TableHead>
                <TableHead className="text-danger-foreground">
                  <div className="flex items-center justify-center gap-1">
                    <XCircle className="h-3 w-3" /> {t("incorrect")}
                  </div>
                </TableHead>
                <TableHead className="text-gray-600">
                  <div className="flex items-center justify-center gap-1">
                    <CircleDashed className="h-3 w-3" /> {t("skip")}</div>
                </TableHead>
                <TableHead className="text-center no-print">{t("operation")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions && submissions.length > 0 ? (
                submissions.map((sub) => {
                  const stats = calculateStats(sub);
                  return (
                    <TableRow
                      key={sub.id}
                      className="border-gray-300 hover:bg-gray-50 transition-colors"
                    >
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-gray-400" />
                          <div className="flex flex-col items-start justify-center">
                            <div>{sub.student?.full_name}</div>
                            <div className="text-xs text-gray-400">
                              {sub.student?.email}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-brand-link">
                        {Number(sub.total_score || 0).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <Clock className="h-3 w-3 text-gray-400" />
                          {calculateTimeTaken(sub.start_time, sub.end_time)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={ratingClass(sub.rating)}>
                          {sub.rating || "N/A"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-emerald-700 text-center">
                        {stats.correct}
                      </TableCell>
                      <TableCell className="font-semibold text-danger-foreground text-center">
                        {stats.incorrect}
                      </TableCell>
                      <TableCell className="font-semibold text-gray-500 text-center">
                        {stats.skipped}
                      </TableCell>
                      <TableCell className="text-right no-print">
                        <div className="flex justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`h-8 w-8 ${ICON_TONE.primary} hover:cursor-pointer`}
                            onClick={() =>
                              router.push(
                                `/dashboard/exams/${examId}/report/${sub.id}`,
                              )
                            }
                            {...iconLabelProps(iconLabels.viewDetails)}
                          >
                            <Printer className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="h-32 text-center text-gray-500"
                  >
                    {t("thereAreNoCompletedAssignmentsYet")}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
          }
          .print-m-0 {
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>
    </div>
  );
}
