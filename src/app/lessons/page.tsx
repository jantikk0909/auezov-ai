"use client";

import { fetchPublicContent, isVisitor } from "@/lib/browser/visitor";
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
  Sparkles,
  Volume2
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { CharacterEntity, LessonEntity } from "@/types/platform";
import { CharacterForceGraph } from "@/components/lessons/CharacterForceGraph";
import { EightMechanicsTrainer } from "@/components/lessons/EightMechanicsTrainer";
import { QaitqandaMedia } from "@/components/lessons/QaitqandaMedia";
import { FactAuthenticityBadge, OrnamentDivider } from "@/components/layout/OrnamentDivider";
import { audienceQr } from "@/lib/qr/defense";

function LessonsContent() {
  const searchParams = useSearchParams();
  const requestedQuiz = searchParams.get("quiz");
  const requestedStage = Number(searchParams.get("stage"));
  const initialStage = requestedQuiz ? 6 : requestedStage >= 1 && requestedStage <= 8 && Number.isInteger(requestedStage) ? requestedStage : 1;
  const isJuryMode = searchParams.get("jury") === "1";

  const { locale } = useApp();
  const [lessons, setLessons] = useState<LessonEntity[]>([]);
  const [characters, setCharacters] = useState<CharacterEntity[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>("lesson-abai-book1");
  const [activeStage, setActiveStage] = useState(initialStage);
  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    requestedQuiz || "quiz-master-8types"
  );
  const [lastFeedback, setLastFeedback] = useState<{
    score: number;
    xp: number;
    wrongTopics: string[];
  } | null>(null);

  useEffect(() => {
    fetchPublicContent("/api/lessons")
      .then((r) => r.json())
      .then((d) => {
        setLessons(d.lessons || []);
        setCharacters(d.characters || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setSelectedQuizId(requestedQuiz || "quiz-master-8types");
    setActiveStage(initialStage);
  }, [initialStage, requestedQuiz]);

  const activeLesson =
    lessons.find((l) => l.id === selectedLessonId) || lessons[0];

  const lessonCharacters = characters.filter(
    (c) => c.work_id === activeLesson?.work_id
  );

  const stageObj = activeLesson?.stages.find((s) => s.stageNumber === activeStage);

  const speakStageSummary = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale === "kz" ? "kk-KZ" : "ru-RU";
    window.speechSynthesis.speak(u);
  };

  if (!activeLesson) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
        Сабақтар жүктелуде... / Загрузка мультимедийных уроков...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {isJuryMode && (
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
          <span className="text-xs uppercase tracking-[0.25em] text-brass">
            8 КЕЗЕҢДІ ПЕДАГОГИКАЛЫҚ СЦЕНАРИЙ • 8 ТРЕНАЖЁР ТҮРІ
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-parchment">
            {locale === "kz" ? activeLesson.title_kz : activeLesson.title_ru}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {lessons.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setSelectedLessonId(l.id);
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
                {l.grade}-{locale === "kz" ? "сынып" : "кл."}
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
              <div className="flex items-center gap-2 text-xs text-brass">
                <Clock className="h-3.5 w-3.5" />
                <span>{activeLesson.duration_min} мин</span>
              </div>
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
            {stageObj.code === "multimedia" && activeLesson.id === "lesson-abai-book1" && <QaitqandaMedia />}
            {stageObj.code === "multimedia" && activeLesson.id !== "lesson-abai-book1" && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brass/35 bg-obsidian p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-brass/20 p-3 text-brass">
                    <Volume2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-parchment">
                      {locale === "kz" ? stageObj.mediaNote_kz : stageObj.mediaNote_ru}
                    </div>
                    <div className="text-xs text-parchment-dim">
                      {locale === "kz"
                        ? "Синхронды дауыстық түсіндірме"
                        : "Голосовое воспроизведение учебного фрагмента"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakStageSummary(
                      locale === "kz" ? stageObj.body_kz : stageObj.body_ru
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2.5 text-xs font-bold text-obsidian"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{locale === "kz" ? "Тыңдау" : "Прослушать разбор"}</span>
                </button>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-brass/15 pt-4">
              <button
                type="button"
                onClick={() => setActiveStage(4)}
                className="text-xs font-semibold text-brass hover:underline"
              >
                {locale === "kz"
                  ? "→ 4-кезең: Кейіпкерлер графына өту"
                  : "→ Перейти к графу персонажей (Этап 4)"}
              </button>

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

          {/* Этапы 6 и 7: Практический тренажёр (все 8 типов заданий) и QR-блиц */}
          {(stageObj.code === "practice" || stageObj.code === "final_test") && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedQuizId("quiz-master-8types")}
                  className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold ${
                    selectedQuizId === "quiz-master-8types"
                      ? "border-brass bg-brass text-obsidian"
                      : "border-brass/35 bg-obsidian-light text-parchment-muted"
                  }`}
                >
                  {locale === "kz"
                    ? (isVisitor ? "Жаттығу (7 тапсырма түрі)" : "Толық кешенді тренажёр (барлық 8 механика + Эссе)")
                    : (isVisitor ? "Тренажёр (7 типов заданий)" : "Полный тренажёр (все 8 типов механик + Эссе)")}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedQuizId("quiz-jury-live")}
                  className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold ${
                    selectedQuizId === "quiz-jury-live"
                      ? "border-brass bg-brass text-obsidian"
                      : "border-brass/35 bg-obsidian-light text-parchment-muted"
                  }`}
                >
                  {locale === "kz"
                    ? "Жюри мен сыныпқа арналған жедел QR-блиц (2 сұрақ)"
                    : "Экспресс QR-блиц для жюри и класса (2 вопроса)"}
                </button>
              </div>

              <EightMechanicsTrainer
                quizId={selectedQuizId}
                locale={locale}
                onComplete={(score, xp, wrongTopics) => {
                  setLastFeedback({ score, xp, wrongTopics });
                }}
              />
            </div>
          )}

          {/* Этап 8: Персональный фидбек и работа над ошибками */}
          {stageObj.code === "feedback" && (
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
                    {lastFeedback
                      ? `${locale === "kz" ? "Соңғы нәтиже" : "Последний результат"}: ${
                          lastFeedback.score
                        }%${isVisitor ? "" : ` (+${lastFeedback.xp} XP)`}`
                      : locale === "kz"
                      ? "6–7 кезеңдегі тренажёрді орындап, нақты ұпай жинаңыз."
                      : "Выполните задания на этапах 6–7 для формирования персонального разбора."}
                  </p>
                </div>
              </div>

              {lastFeedback && lastFeedback.wrongTopics.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-brass">
                    {locale === "kz"
                      ? "Қайталауға ұсынылатын тақырыптар:"
                      : "Рекомендуем повторить разделы:"}
                  </div>
                  {lastFeedback.wrongTopics.map((wt, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-xl border border-brass/25 bg-obsidian p-3 text-sm text-parchment"
                    >
                      <span>{wt}</span>
                      <Link
                        href="/library/abai-zholy"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brass hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{locale === "kz" ? "Мәтінді ашу" : "Открыть в ридере"}</span>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {locale === "kz"
                      ? (isVisitor ? "Барлық негізгі тақырыптар меңгерілді!" : "Барлық негізгі тақырыптар жоғары деңгейде меңгерілді! Оқушы кабинетінде XP жаңартылды.")
                      : (isVisitor ? "Все основные темы освоены!" : "Отличное владение материалом! Очки XP зачислены в Личный кабинет учащегося.")}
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
