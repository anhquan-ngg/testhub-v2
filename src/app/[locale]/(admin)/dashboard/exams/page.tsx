"use client";

import { useLocale, useTranslations } from "next-intl";
import { intlLocales } from "@/i18n/config";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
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
import { ICON_TONE, iconLabelProps, useIconLabels } from "@/lib/icon-button";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  BarChart3,
} from "lucide-react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import apiClient from "@/lib/api-client";
import { ENDPOINTS } from "@/constants/endpoints";
import { examStatusClass, examTypeClass } from "@/lib/exam-style";

type PageResult<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};

type AdminExam = {
  id: string;
  title: string;
  lecturer?: { full_name: string } | null;
  topic?: string | { name: string } | null;
  exam_start_time: string;
  exam_end_time: string;
  duration: number;
  practice: boolean;
  status: string;
};

export default function ExamsPage() {
  const t = useTranslations("admin.exams");
  const iconLabels = useIconLabels();
  const locale = useLocale();
  const router = useRouter();
  const [exams, setExams] = useState<AdminExam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const requestId = useRef(0);
  const [error, setError] = useState<unknown>(null);
  const [totalCount, setTotalCount] = useState(0);
  // const [students] = useState(mockStudents);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(searchTerm); setCurrentPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  const fetchExams = useCallback(
    async (page = currentPage, limit = itemsPerPage, search = debouncedSearch) => {
      const id = ++requestId.current;
      setIsLoading(true);
      try {
        const response = await apiClient.get<PageResult<AdminExam>>(
          ENDPOINTS.EXAMS.BASE,
          {
            params: {
              page,
              limit,
              search: search || undefined,
            },
          },
        );
        if (id !== requestId.current) return;
        setExams(response.data.data ?? []);
        setTotalCount(response.data.total ?? 0);
        setError(null);
      } catch (err) {
        if (id === requestId.current) setError(err);
      } finally {
        if (id === requestId.current) { setIsLoading(false); setHasLoaded(true); }
      }
    },
    [currentPage, itemsPerPage, debouncedSearch],
  );

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    if (error) {
      toast.error(t("anErrorOccurredWhileLoadingData"));
    }
  }, [error, t]);

  if (isLoading && !hasLoaded) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner />
      </div>
    );
  }

  const totalPages = Math.ceil(totalCount / itemsPerPage);
  const paginatedExams = exams || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-neutral-900">{t("examManagement")}</h2>
        <p className="mt-1 text-sm text-neutral-500">{t("seeAListOfAllTests")}</p>
      </div>

      <Card className="border-gray-300 bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-neutral-900">
            {t("listOfAllExams")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                placeholder={t("searchForExam")}
                className="border-gray-300 bg-card pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {isLoading && <div className="flex justify-center py-4"><Spinner /></div>}
          <div className="overflow-x-auto rounded-lg border border-gray-300 bg-card">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-300 bg-gray-50">
                <TableHead>{t("testName")}</TableHead>
                <TableHead>{t("creator")}</TableHead>
                <TableHead>{t("topic")}</TableHead>
                <TableHead>{t("begin")}</TableHead>
                <TableHead>{t("end")}</TableHead>
                <TableHead>{t("duration")}</TableHead>
                <TableHead>{t("examType")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                {/* <TableHead>Sinh viên</TableHead> */}
                <TableHead className="text-right">{t("operation")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedExams.map((exam) => (
                <TableRow key={exam.id} className="border-gray-300">
                  <TableCell className="font-medium">{exam.title}</TableCell>
                  <TableCell>{exam.lecturer?.full_name ?? "—"}</TableCell>
                  <TableCell>
                    {typeof exam.topic === "string"
                      ? exam.topic
                      : exam.topic?.name ?? "N/A"}
                  </TableCell>
                  <TableCell>
                    {new Date(exam.exam_start_time).toLocaleString(intlLocales[locale])}
                  </TableCell>
                  <TableCell>
                    {new Date(exam.exam_end_time).toLocaleString(intlLocales[locale])}
                  </TableCell>
                  <TableCell>{exam.duration} {t("minute")}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={examTypeClass(exam.practice)}>
                      {exam.practice ? t("practice") : t("official")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        exam.status === "ACTIVE" || exam.status === "INACTIVE"
                          ? examStatusClass(exam.status)
                          : "border-sky-200 bg-sky-50 text-sky-700"
                      }
                    >
                      {exam.status}
                    </Badge>
                  </TableCell>
                  {/* <TableCell>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-brand-link hover:text-brand-link"
                        >
                          <Users className="h-4 w-4 mr-2" />
                          {exam.students || 0}
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-card border-gray-300">
                        <DialogHeader>
                          <DialogTitle>Danh sách sinh viên</DialogTitle>
                          <DialogDescription>
                            Danh sách sinh viên cho bài thi: {exam.title}
                          </DialogDescription>
                        </DialogHeader>
                        {isLoading && <div className="flex justify-center py-4"><Spinner /></div>}
          <Table>
                          <TableHeader>
                            <TableRow className="border-gray-300">
                              <TableHead>Tên sinh viên</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead>Trạng thái</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {students.map((student) => (
                              <TableRow
                                key={student.id}
                                className="border-gray-300"
                              >
                                <TableCell>{student.name}</TableCell>
                                <TableCell>{student.email}</TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      student.status === "Đã đăng ký"
                                        ? "default"
                                        : "secondary"
                                    }
                                  >
                                    {student.status}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </DialogContent>
                    </Dialog>
                  </TableCell> */}
                  <TableCell className="text-center">
                    <div className="flex justify-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          router.push(`/dashboard/exams/${exam.id}/report`)
                        }
                        className={`h-8 w-8 ${ICON_TONE.primary} hover:cursor-pointer`}
                        {...iconLabelProps(iconLabels.viewReport)}
                      >
                        <BarChart3 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>

          {totalPages > 0 && (
            <div className="flex items-center justify-end space-x-2 py-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                className="bg-brand-action hover:bg-brand-hover border-none text-white hover:cursor-pointer"
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
                {t("before")}</Button>
              <div className="text-sm font-medium">
                {t("pageOf", { page: currentPage, total: totalPages })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                }
                className="bg-brand-action hover:bg-brand-hover border-none text-white hover:cursor-pointer"
                disabled={currentPage === totalPages}
              >
                {t("next")}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
