"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip
} from "chart.js";
import { Bar } from "react-chartjs-2";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Flame,
  Monitor,
  PlusCircle,
  RefreshCw,
  Sparkles,
  Users
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { lessonReading } from "@/lib/lessons/reading-sources";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);
const preparedLessons = Object.values(lessonReading).sort((a, b) => a.grade - b.grade);

export default function TeacherDashboardPage() {
  const router = useRouter();
  const { locale, setBoardMode } = useApp();

  const [data, setData] = useState<any>(null);
  const [liveSync, setLiveSync] = useState<boolean>(true);

  const [kmzhTopic, setKmzhTopic] = useState("«Абай жолы»: «Қайтқанда»");
  const [kmzhGrade, setKmzhGrade] = useState(11);
  const [kmzhOutput, setKmzhOutput] = useState("");
  const [kmzhLoading, setKmzhLoading] = useState(false);

  // Конструктор нового урока
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonGrade, setNewLessonGrade] = useState(11);
  const [newLessonDeadline, setNewLessonDeadline] = useState("2026-12-25");
  const [lessonCreatedMsg, setLessonCreatedMsg] = useState("");

  // Создание нового класса
  const [newGroupName, setNewGroupName] = useState("");

  // Выставление оценки за эссе
  const [gradeInputs, setGradeInputs] = useState<Record<string, { grade: string; feedback: string }>>({});

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await fetch("/api/teacher/dashboard", { cache: "no-store" });
      const json = await res.json();
      setData(json);
    } catch {}
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Автообновление графиков в реальном времени (для демонстрации ответов жюри на защите 5:30–7:00!)
  useEffect(() => {
    if (!liveSync) return;
    const iv = setInterval(fetchAnalytics, 3500);
    return () => clearInterval(iv);
  }, [liveSync, fetchAnalytics]);

  const handleGenerateKmzh = async () => {
    setKmzhLoading(true);
    try {
      const res = await fetch("/api/teacher/kmzh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: kmzhTopic, grade: kmzhGrade, locale })
      });
      const json = await res.json();
      setKmzhOutput(json.kmzh || "");
    } finally {
      setKmzhLoading(false);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLessonTitle.trim()) return;
    await fetch("/api/teacher/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_lesson",
        title_kz: newLessonTitle.trim(),
        title_ru: newLessonTitle.trim(),
        work_id: "work-abai-zholy",
        grade: newLessonGrade,
        deadline: newLessonDeadline
      })
    });
    setNewLessonTitle("");
    setLessonCreatedMsg(
      locale === "kz"
        ? "Сабақ жарияланды және оқушылар тізіміне қосылды!"
        : "Урок опубликован в модуле «Уроки»!"
    );
    setTimeout(() => setLessonCreatedMsg(""), 3000);
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    await fetch("/api/teacher/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_group", name: newGroupName.trim(), grade: 11 })
    });
    setNewGroupName("");
    await fetchAnalytics();
  };

  const handleGradeEssay = async (subId: string) => {
    const item = gradeInputs[subId] || { grade: "90", feedback: "Дәлелді, жақсы жұмыс!" };
    await fetch("/api/teacher/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "grade_essay",
        submissionId: subId,
        grade: Number(item.grade || 90),
        feedback: item.feedback
      })
    });
    await fetchAnalytics();
  };

  // Экспорт ведомостей успеваемости в формат Excel (.xlsx) через SheetJS (ТЗ 5.2)
  const exportToExcel = () => {
    if (!data?.students) return;
    const rows = data.students.map((st: any, idx: number) => ({
      "№": idx + 1,
      "ФИО / Аты-жөні": st.full_name,
      "Класс / Сынып": st.group_name,
      Email: st.email,
      "Уровень / Деңгей": st.level,
      XP: st.xp,
      "Попыток / Тапсыру саны": st.attempts_count,
      "Средний балл (%)": st.avg_score
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Успеваемость_Әуезов_Әлемі");
    XLSX.writeFile(wb, "Auezov_World_Class_Report.xlsx");
  };

  const launchInteractiveBoard = () => {
    setBoardMode(true);
    router.push("/lessons");
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
        Мұғалім панелі жүктелуде...
      </div>
    );
  }

  const chartData = {
    labels: data.students.map((s: any) => s.full_name.split(" ")[0]),
    datasets: [
      {
        label: locale === "kz" ? "Орташа балл (%)" : "Средний балл (%)",
        data: data.students.map((s: any) => s.avg_score),
        backgroundColor: "#D1B078",
        borderRadius: 8
      },
      {
        label: "XP / 10",
        data: data.students.map((s: any) => Math.round(s.xp / 10)),
        backgroundColor: "#35483C",
        borderRadius: 8
      }
    ]
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      {/* Шапка панели учителя + Экспорт .xlsx + Режим интерактивной доски */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.26em] text-brass">
            ОҚЫТУШЫ ПАНЕЛІ • LIVE АНАЛИТИКА • ҚМЖ ГЕНЕРАТОРЫ
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-parchment">
            {locale === "kz"
              ? "Мұғалімнің цифрлық басқару орталығы"
              : "Панель управления преподавателя"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLiveSync((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              liveSync
                ? "border-emerald-300 bg-emerald-steppe text-parchment"
                : "border-brass/35 bg-obsidian-light text-parchment-muted"
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${liveSync ? "animate-spin" : ""}`} />
            <span>Live-жаңарту (3.5 c)</span>
          </button>

          <button
            type="button"
            onClick={launchInteractiveBoard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass/50 bg-obsidian-light px-4 py-2.5 text-xs font-bold text-brass-light hover:bg-brass/15"
          >
            <Monitor className="h-4 w-4 text-brass" />
            <span>
              {locale === "kz" ? "Интерактивті тақта режимі" : "Режим интерактивной доски"}
            </span>
          </button>

          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2.5 text-xs sm:text-sm font-bold text-obsidian shadow-brassGlow hover:bg-brass-light"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <Download className="h-3.5 w-3.5" />
            <span>Excel (.xlsx) жүктеу</span>
          </button>
        </div>
      </div>

      {/* Метрики реального времени */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="museum-card rounded-2xl p-5">
          <div className="text-xs text-parchment-dim">
            {locale === "kz" ? "Сыныптағы оқушылар" : "Активных учащихся"}
          </div>
          <div className="mt-1 font-serif text-3xl font-bold text-parchment">
            {data.summary.totalStudents}
          </div>
        </div>
        <div className="museum-card rounded-2xl p-5">
          <div className="text-xs text-parchment-dim">
            {locale === "kz" ? "Сыныптың орташа үлгерімі" : "Средний балл в реальном времени"}
          </div>
          <div className="mt-1 font-serif text-3xl font-bold text-brass">
            {data.summary.avgClassScore}%
          </div>
        </div>
        <div className="museum-card rounded-2xl p-5">
          <div className="text-xs text-parchment-dim">
            {locale === "kz" ? "Қабылданған жауаптар (QR + Сабақ)" : "Всего отправленных работ"}
          </div>
          <div className="mt-1 font-serif text-3xl font-bold text-emerald-300">
            {data.summary.totalSubmissions}
          </div>
        </div>
      </div>

      {/* График успеваемости Chart.js + Тепловая карта сложных вопросов */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 museum-card rounded-2xl p-6">
          <h2 className="font-serif text-2xl font-bold text-parchment mb-4">
            {locale === "kz"
              ? "Оқушылар мен QR-қатысушылардың үлгерім графигі"
              : "Динамика баллов и опыта класса (Chart.js Live)"}
          </h2>
          <div className="h-64">
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { labels: { color: "#F5EFE3" } }
                },
                scales: {
                  x: { ticks: { color: "#C8C0B0" }, grid: { color: "rgba(209,176,120,0.1)" } },
                  y: { ticks: { color: "#C8C0B0" }, grid: { color: "rgba(209,176,120,0.1)" } }
                }
              }}
            />
          </div>
        </div>

        {/* Тепловая карта сложных вопросов */}
        <div className="lg:col-span-5 museum-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-brass">
            <Flame className="h-5 w-5" />
            <h2 className="font-serif text-2xl font-bold text-parchment">
              {locale === "kz"
                ? "Күрделі тақырыптардың жылу картасы"
                : "Тепловая карта частых ошибок"}
            </h2>
          </div>
          <p className="text-xs text-parchment-muted">
            {locale === "kz"
              ? "Оқушылар ең көп қателесетін тақырыптар автоматты түрде қызыл-алтын түспен ерекшеленеді:"
              : "Темы, в которых учащиеся допускают больше всего ошибок:"}
          </p>

          <div className="space-y-2.5 pt-1">
            {data.heatmap.map((hm: { topic: string; errors: number }, idx: number) => (
              <div
                key={idx}
                className="rounded-xl border border-terracotta bg-gradient-to-r from-terracotta/45 to-obsidian p-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs sm:text-sm font-medium text-parchment">
                  {hm.topic}
                </span>
                <span className="rounded-full bg-red-900/70 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-200">
                  {hm.errors} {locale === "kz" ? "қате" : "ошиб."}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Поурочные планы */}
      <div className="museum-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-brass">
          <Sparkles className="h-5 w-5" />
          <h2 className="font-serif text-2xl font-bold text-parchment">
            {locale === "kz" ? "Сабақ жоспары (ҚМЖ)" : "План урока (ҚМЖ)"}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {preparedLessons.map(({ title, grade }) => (
            <button key={title} type="button" className="site-button site-button-outline"
              onClick={() => {
                setKmzhTopic(`«${title}»`);
                setKmzhGrade(grade);
                setKmzhOutput("");
              }}>
              {`«${title}» · ${grade}${locale === "kz" ? "-сынып" : " класс"}`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            aria-label={locale === "kz" ? "Сабақ тақырыбы" : "Тема урока"}
            value={kmzhTopic}
            onChange={(e) => setKmzhTopic(e.target.value)}
            className="sm:col-span-8 rounded-xl border border-brass/35 bg-obsidian px-4 py-3 text-sm text-parchment"
          />
          <select
            aria-label={locale === "kz" ? "Сынып" : "Класс"}
            value={kmzhGrade}
            onChange={(e) => setKmzhGrade(Number(e.target.value))}
            className="sm:col-span-2 rounded-xl border border-brass/35 bg-obsidian px-3 py-3 text-sm text-parchment"
          >
            {[7, 8, 9, 10, 11].map((g) => (
              <option key={g} value={g}>
                {g}-{locale === "kz" ? "сынып" : "класс"}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={kmzhLoading}
            onClick={handleGenerateKmzh}
            className="sm:col-span-2 rounded-xl bg-brass px-4 py-3 text-xs sm:text-sm font-bold text-obsidian shadow-brassGlow hover:bg-brass-light"
          >
            {kmzhLoading
              ? "..."
              : locale === "kz"
              ? "ҚМЖ жасау"
              : "Сгенерировать"}
          </button>
        </div>

        {kmzhOutput && (
          <pre className="whitespace-pre-wrap rounded-2xl border border-brass/35 bg-obsidian p-5 font-sans text-xs sm:text-sm leading-relaxed text-parchment">
            {kmzhOutput}
          </pre>
        )}
      </div>

      {/* Сетка: Управление классами + Конструктор уроков с дедлайном */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 museum-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-brass">
            <Users className="h-5 w-5" />
            <h3 className="font-serif text-xl font-bold text-parchment">
              {locale === "kz"
                ? "Сыныптар мен шақыру кодтары"
                : "Управление классами и учебными группами"}
            </h3>
          </div>
          <div className="space-y-2">
            {data.groups.map((g: any) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-xl border border-brass/25 bg-obsidian p-3 text-xs sm:text-sm"
              >
                <div>
                  <div className="font-semibold text-parchment">{g.name}</div>
                  <div className="text-xs text-parchment-dim">
                    Оқушы саны: {g.student_count}
                  </div>
                </div>
                <span className="rounded-lg bg-brass/20 border border-brass/50 px-3 py-1 font-mono text-xs font-bold text-brass-light">
                  CODE: {g.invite_code}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder={locale === "kz" ? "Жаңа сынып атауы (10 «Ә»)" : "Новый класс (10 «Б»)"}
              className="flex-1 rounded-xl border border-brass/30 bg-obsidian px-3 py-2 text-xs text-parchment"
            />
            <button
              type="button"
              onClick={handleCreateGroup}
              className="inline-flex items-center gap-1 rounded-xl border border-brass px-3.5 py-2 text-xs font-bold text-brass hover:bg-brass hover:text-obsidian"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Қосу</span>
            </button>
          </div>
        </div>

        {/* Конструктор урока с дедлайном */}
        <form
          onSubmit={handleCreateLesson}
          className="lg:col-span-6 museum-card rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-serif text-xl font-bold text-parchment">
            {locale === "kz"
              ? "Мультимедиалық сабақ және дедлайн конструкторы"
              : "Конструктор урока и домашнего задания с дедлайном"}
          </h3>
          <input
            type="text"
            required
            value={newLessonTitle}
            onChange={(e) => setNewLessonTitle(e.target.value)}
            placeholder={
              locale === "kz"
                ? "Сабақ тақырыбын енгізіңіз..."
                : "Название нового урока..."
            }
            className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2.5 text-sm text-parchment"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={newLessonGrade}
              onChange={(e) => setNewLessonGrade(Number(e.target.value))}
              className="rounded-xl border border-brass/30 bg-obsidian px-3 py-2.5 text-xs text-parchment"
            >
              {[7, 8, 9, 10, 11].map((g) => (
                <option key={g} value={g}>
                  {g}-{locale === "kz" ? "сынып" : "класс"}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newLessonDeadline}
              onChange={(e) => setNewLessonDeadline(e.target.value)}
              className="rounded-xl border border-brass/30 bg-obsidian px-3 py-2.5 text-xs text-parchment"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-brass py-2.5 text-xs sm:text-sm font-bold text-obsidian hover:bg-brass-light"
          >
            {locale === "kz"
              ? "8-кезеңді сабақты жариялау"
              : "Создать и опубликовать урок"}
          </button>
          {lessonCreatedMsg && (
            <div className="text-xs text-emerald-300 font-medium">
              {lessonCreatedMsg}
            </div>
          )}
        </form>
      </div>

      {/* Проверка эссе с просмотром рецензии «AI Емтихан» и детектора onPaste */}
      <div className="museum-card rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="font-serif text-2xl font-bold text-parchment">
          {locale === "kz"
            ? "Эсселерді тексеру («AI Емтихан» алдын ала рецензиясы + Анти-чит onPaste)"
            : "Проверка эссе с рецензией «AI Емтихан» и индикатором вставки текста"}
        </h2>

        <div className="space-y-4">
          {data.submissions
            .filter((s: any) => s.essayText)
            .map((sub: any) => (
              <div
                key={sub.id}
                className="rounded-2xl border border-brass/30 bg-obsidian/90 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-parchment">
                    {sub.studentName} —{" "}
                    <span className="text-brass">
                      {locale === "kz" ? sub.quiz_title_kz : sub.quiz_title_ru}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {sub.pasteDetected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-900/70 border border-amber-400/50 px-3 py-0.5 text-xs text-amber-200 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        onPaste: {sub.pasteCount}x
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-steppe px-3 py-0.5 text-xs text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Өз қолымен жазылған
                      </span>
                    )}
                  </div>
                </div>

                <p className="rounded-xl bg-obsidian-light p-3.5 text-sm text-parchment">
                  «{sub.essayText}»
                </p>

                {sub.aiFeedback && (
                  <div className="rounded-xl border border-brass/30 bg-brass/10 p-3 text-xs text-brass-light">
                    {sub.aiFeedback}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="Баға (0-100)"
                    defaultValue={sub.teacherGrade ?? 92}
                    onChange={(e) =>
                      setGradeInputs((p) => ({
                        ...p,
                        [sub.id]: {
                          grade: e.target.value,
                          feedback: p[sub.id]?.feedback || sub.teacherFeedback || ""
                        }
                      }))
                    }
                    className="w-full sm:w-28 rounded-xl border border-brass/35 bg-obsidian px-3 py-2 text-xs text-parchment"
                  />
                  <input
                    type="text"
                    placeholder={
                      locale === "kz"
                        ? "Мұғалімнің қорытынды пікірі..."
                        : "Итоговый комментарий учителя..."
                    }
                    defaultValue={
                      sub.teacherFeedback ||
                      "Тарихи контекст пен кейіпкер мотиві дұрыс ашылған!"
                    }
                    onChange={(e) =>
                      setGradeInputs((p) => ({
                        ...p,
                        [sub.id]: {
                          grade: p[sub.id]?.grade || String(sub.teacherGrade ?? 92),
                          feedback: e.target.value
                        }
                      }))
                    }
                    className="flex-1 w-full rounded-xl border border-brass/35 bg-obsidian px-3 py-2 text-xs text-parchment"
                  />
                  <button
                    type="button"
                    onClick={() => handleGradeEssay(sub.id)}
                    className="w-full sm:w-auto rounded-xl bg-brass px-4 py-2 text-xs font-bold text-obsidian hover:bg-brass-light"
                  >
                    {sub.teacherGrade
                      ? `${locale === "kz" ? "Бағаланды" : "Оценено"} (${sub.teacherGrade})`
                      : locale === "kz"
                      ? "Баға қою"
                      : "Выставить оценку"}
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
