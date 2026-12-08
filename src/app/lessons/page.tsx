"use client";

import { fetchPublicContent, isVisitor, publicPath } from "@/lib/browser/visitor";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  Play,
  Sparkles
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { CharacterEntity, LessonEntity } from "@/types/platform";
import { CharacterForceGraph } from "@/components/lessons/CharacterForceGraph";
import { EightMechanicsTrainer } from "@/components/lessons/EightMechanicsTrainer";
import { QaitqandaMedia } from "@/components/lessons/QaitqandaMedia";
import { FactAuthenticityBadge, OrnamentDivider } from "@/components/layout/OrnamentDivider";
import { audienceQr } from "@/lib/qr/defense";
import { lessonReading } from "@/lib/lessons/reading-sources";

interface LessonQuiz {
  id: string;
  lesson_id: string;
  title_kz: string;
  title_ru: string;
  type: string;
}

function LessonsContent() {
  const searchParams = useSearchParams();
  const requestedQuiz = searchParams.get("quiz");
  const requestedWork = searchParams.get("work");
  const requestedStage = Number(searchParams.get("stage"));
  const initialStage = requestedQuiz ? 6 : requestedStage >= 1 && requestedStage <= 8 && Number.isInteger(requestedStage) ? requestedStage : 1;
  const isJuryMode = searchParams.get("jury") === "1";

  const { locale } = useApp();
  const kz = locale === "kz";
  const [lessons, setLessons] = useState<LessonEntity[]>([]);
  const [quizzes, setQuizzes] = useState<LessonQuiz[]>([]);
  const [characters, setCharacters] = useState<CharacterEntity[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState(initialStage);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(requestedQuiz);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [lastFeedback, setLastFeedback] = useState<{
    quizId: string;
    score: number;
    xp: number;
    wrongTopics: string[];
  } | null>(null);

  useEffect(() => {
    fetchPublicContent("/api/lessons")
      .then((r) => {
        if (!r.ok) throw new Error(`Lessons: ${r.status}`);
        return r.json();
      })
      .then((d) => {
        setLessons(d.lessons || []);
        setQuizzes(d.quizzes || []);
        setCharacters(d.characters || []);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(() => {
    setSelectedLessonId(null);
    setSelectedQuizId(requestedQuiz);
    setActiveStage(initialStage);
  }, [initialStage, requestedQuiz, requestedWork]);

  const requestedQuizLessonId = quizzes.find((quiz) => quiz.id === requestedQuiz)?.lesson_id;
  const activeLesson =
    lessons.find((l) => l.id === selectedLessonId) ??
    lessons.find((l) => l.id === requestedQuizLessonId) ??
    lessons.find((l) => l.work_id === requestedWork) ??
    lessons.find((l) => l.id === "lesson-abai-book1") ?? lessons[0];

  const lessonQuizzes = quizzes.filter((quiz) => quiz.lesson_id === activeLesson?.id);
  const activeQuiz = lessonQuizzes.find((quiz) => quiz.id === selectedQuizId) ??
    lessonQuizzes.find((quiz) => quiz.type === "lesson") ?? lessonQuizzes[0];
  const feedback = lastFeedback?.quizId === activeQuiz?.id ? lastFeedback : null;
  const reading = activeLesson && lessonReading[activeLesson.work_id];
  const isHomecomingLesson = activeLesson?.id === "lesson-abai-book1";
  const isPreparedLesson = activeLesson?.stages.some((stage) => stage.minutes !== undefined);

  const lessonCharacters = characters.filter(
    (c) => c.work_id === activeLesson?.work_id
  );

  const stageObj = activeLesson?.stages.find((s) => s.stageNumber === activeStage);

  const speakStage = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = kz ? "kk-KZ" : "ru-RU";
    window.speechSynthesis.speak(utterance);
  };

  if (!activeLesson) {
    const messages = {
      loading: kz ? "Сабақтар жүктелуде…" : "Загружаем уроки…",
      ready: kz ? "Жарияланған сабақ жоқ." : "Опубликованных уроков пока нет.",
      error: kz ? "Сабақтарды жүктеу мүмкін болмады. Бетті жаңартыңыз." : "Не удалось загрузить уроки. Обновите страницу."
    };
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
        {messages[status]}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {isJuryMode && activeQuiz?.id === "quiz-jury-live" && (
        <div className="mb-6 rounded-2xl border-2 border-brass bg-brass/15 p-4 text-sm text-parchment flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold text-brass-light">
            <Sparkles className="h-5 w-5 text-brass" />
            <span>
              {locale === "kz"
                ? (isVisitor ? "Екі сұраққа жауап беріп, нәтижеңізді бірден көріңіз." : "Қазылар алқасының интерактивті режимі: 2 сұраққа жауап беріңіз — нәтиже Мұғалім панелінде тікелей көрсетіледі!")
                : (isVisitor ? "Ответьте на два вопроса и сразу узнайте результат." : "Режим живого интерактива жюри: ответьте на 2 вопроса ниже — статистика мгновенно обновится на экране учителя!")}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={audienceQr.target_url} className="inline-flex min-h-10 items-center rounded-lg border border-brass/50 px-3 text-sm font-semibold text-brass-light hover:bg-brass/15">
              {locale === "kz" ? "Қорғау бағыты" : "К маршруту защиты"}
            </Link>
            {process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" && <Link href="/dashboard/teacher" className="inline-flex min-h-10 items-center rounded-lg bg-brass px-3 text-sm font-bold text-obsidian">
              {locale === "kz" ? "Мұғалім экраны" : "Экран учителя"}
            </Link>}
          </div>
        </div>
      )}

      {/* Выбор урока */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-parchment">
            {locale === "kz" ? activeLesson.title_kz : activeLesson.title_ru}
          </h1>
          <p className="mt-2 text-sm text-parchment-muted">
            {kz ? `${activeLesson.grade}-сынып` : `${activeLesson.grade} класс`} · {activeLesson.duration_min} {kz ? "минут" : "мин"}
          </p>
          {reading && isPreparedLesson && (
            <a className="mt-3 inline-block text-sm font-semibold text-brass-light underline"
              href={isVisitor ? publicPath(`/worksheets/${activeLesson.slug}-${locale}-worksheet.html`) : `/api/lessons/${encodeURIComponent(activeLesson.slug)}/handout?lang=${locale}`}
              download={`${activeLesson.slug}-${locale}-worksheet.html`}>
              {kz ? "Интернетсіз жұмыс парағын жүктеу" : "Скачать рабочий лист для офлайн-урока"}
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {lessons.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setSelectedLessonId(l.id);
                setSelectedQuizId(null);
                setActiveStage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                l.id === activeLesson.id
                  ? "border-brass bg-brass text-obsidian"
                  : "border-brass/30 bg-obsidian-light text-parchment-muted hover:border-brass"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>
                {l.stages.some((stage) => stage.minutes !== undefined) && lessonReading[l.work_id]
                  ? `«${lessonReading[l.work_id].title}»`
                  : kz ? l.title_kz : l.title_ru}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Навигатор по 8 педагогическим этапам урока */}
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {activeLesson.stages.map((st) => {
          const current = st.stageNumber === activeStage;
          return (
            <button
              key={st.stageNumber}
              type="button"
              onClick={() => setActiveStage(st.stageNumber)}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                current
                  ? "border-brass bg-brass/20 text-parchment shadow-brassGlow"
                  : "border-brass/20 bg-obsidian-light/80 text-parchment-muted hover:border-brass/50"
              }`}
            >
              <span className="font-mono text-[11px] font-bold text-brass">
                {locale === "kz" ? `${st.stageNumber}-кезең` : `Этап ${st.stageNumber}`}
              </span>
              <span className="mt-1 line-clamp-2 text-xs font-medium">
                {(locale === "kz" ? st.title_kz : st.title_ru).replace(/^\d+-[^.]+\.\s*/, "")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Контент текущего этапа */}
      {stageObj && (
        <div className="mt-6 space-y-6">
          <div className="museum-card rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {stageObj.minutes && (
                <div className="flex items-center gap-2 text-xs text-brass">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{stageObj.minutes} {kz ? "минут" : "мин"}</span>
                </div>
              )}
              {stageObj.factType && (
                <FactAuthenticityBadge type={stageObj.factType} locale={locale} />
              )}
            </div>

            <h2 className="mt-3 font-serif text-2xl sm:text-3xl font-bold text-parchment">
              {locale === "kz" ? stageObj.title_kz : stageObj.title_ru}
            </h2>
            <p className="mt-3 text-base sm:text-lg leading-relaxed text-parchment-muted">
              {locale === "kz" ? stageObj.body_kz : stageObj.body_ru}
            </p>

            {/* Мультимедийные материалы этапа 3 */}
            {stageObj.code === "multimedia" && isHomecomingLesson && <QaitqandaMedia />}
            {stageObj.code === "multimedia" && !isPreparedLesson && (
              <button type="button" className="site-button site-button-outline mt-4"
                onClick={() => speakStage(kz ? stageObj.body_kz : stageObj.body_ru)}>
                <Play size={16} />{kz ? "Түсіндірмені тыңдау" : "Прослушать пояснение"}
              </button>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-brass/15 pt-4">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-brass-light">
                {reading && !(stageObj.code === "multimedia" && isHomecomingLesson) && (
                  <>
                    <a href={reading.url} target="_blank" rel="noreferrer" className="underline">
                      {reading.edition?.[locale] ?? (kz ? "Түпнұсқа мәтінді оқу" : "Читать оригинал на казахском")}
                    </a>
                    <Link href={reading.library} className="underline">{kz ? "Оқу мазмұндамасы" : "Учебный пересказ"}</Link>
                  </>
                )}
                {stageObj.code === "context" && isHomecomingLesson && (
                  <Link href="/map" className="underline">{kz ? "Картадан бағытты көру" : "Открыть маршрут на карте"}</Link>
                )}
                {stageObj.code === "context" && reading?.historyUrl && (
                  <a href={reading.historyUrl} target="_blank" rel="noreferrer" className="underline">
                    {kz ? "Қарқара туралы тарихи мақала" : "Историческая статья о Каркаре"}
                  </a>
                )}
              </div>
              {activeStage < 8 && (
                <button
                  type="button"
                  onClick={() => setActiveStage((s) => Math.min(8, s + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2 text-xs font-bold text-obsidian"
                >
                  <span>
                    {locale === "kz" ? "Келесі кезең" : "Следующий этап"}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Этап 4: Интерактивный граф взаимоотношений персонажей */}
          {stageObj.code === "character_graph" && (
            <CharacterForceGraph characters={lessonCharacters} locale={locale} />
          )}

          {activeQuiz && (stageObj.code === "practice" || (stageObj.code === "final_test" && !isPreparedLesson)) && (
            <div className="space-y-4">
              {lessonQuizzes.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {lessonQuizzes.map((quiz) => (
                <button
                  key={quiz.id}
                  type="button"
                  aria-pressed={activeQuiz.id === quiz.id}
                  onClick={() => setSelectedQuizId(quiz.id)}
                  className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold ${
                    activeQuiz.id === quiz.id
                      ? "border-brass bg-brass text-obsidian"
                      : "border-brass/35 bg-obsidian-light text-parchment-muted"
                  }`}
                >
                  {isVisitor && quiz.id === "quiz-master-8types"
                    ? (kz ? "Жалпы тренажёр" : "Общий тренажёр")
                    : kz ? quiz.title_kz : quiz.title_ru}
                </button>
                ))}
              </div>
              )}

              <EightMechanicsTrainer
                key={activeQuiz.id}
                quizId={activeQuiz.id}
                locale={locale}
                onComplete={(score, xp, wrongTopics) => {
                  setLastFeedback({ quizId: activeQuiz.id, score, xp, wrongTopics });
                }}
              />
            </div>
          )}

          {/* Этап 8: Персональный фидбек и работа над ошибками */}
          {stageObj.code === "feedback" && feedback && (
            <div className="museum-card rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-3">
                <Award className="h-8 w-8 text-brass" />
                <div>
                  <h3 className="font-serif text-2xl font-bold text-parchment">
                    {locale === "kz"
                      ? "Жеке білім траекториясы және ұсыныстар"
                      : "Персональная образовательная сводка"}
                  </h3>
                  <p className="text-sm text-parchment-muted">
                    {`${kz ? "Соңғы нәтиже" : "Последний результат"}: ${feedback.score}%${isVisitor ? "" : ` (+${feedback.xp} XP)`}`}
                  </p>
                </div>
              </div>

              {feedback.wrongTopics.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-brass">
                    {locale === "kz"
                      ? "Қайталауға ұсынылатын тақырыптар:"
                      : "Рекомендуем повторить разделы:"}
                  </div>
                  {Array.from(new Set(feedback.wrongTopics)).map((wt) => (
                    <div
                      key={wt}
                      className="flex items-center justify-between rounded-xl border border-brass/25 bg-obsidian p-3 text-sm text-parchment"
                    >
                      <span>{wt}</span>
                      {reading && <Link
                        href={reading.library}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brass hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{kz ? "Оқу мазмұндамасы" : "Открыть пересказ"}</span>
                      </Link>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {kz ? "Тренажёрдегі барлық жауап дұрыс." : "Все ответы в тренажёре верны."}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <OrnamentDivider variant="koshkar" className="mt-10" />
    </div>
  );
}

export default function LessonsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-20 text-center text-parchment-muted">
          Жүктелуде...
        </div>
      }
    >
      <LessonsContent />
    </Suspense>
  );
}
