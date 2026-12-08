"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  Bookmark,
  BookOpen,
  Compass,
  FileText,
  PlayCircle,
  Sparkles
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";

export default function StudentDashboardPage() {
  const { locale } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch("/api/student/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data?.profile) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
        Оқушы кабинеті жүктелуде...
      </div>
    );
  }

  const { profile, achievements, progress, submissions, recommendations } = data;
  const xpPercent = Math.min(
    100,
    Math.round((profile.xp / profile.nextThreshold) * 100)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      {/* Профиль исследователя с геймификацией: уровень, XP и переход по ролям */}
      <div className="museum-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brass px-3 py-1 text-xs font-bold text-obsidian">
              <Sparkles className="h-3.5 w-3.5" />
              {locale === "kz" ? profile.level_kz : profile.level_ru}
            </span>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-parchment">
              {profile.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-parchment-muted">
              {profile.groupName} • {profile.email}
            </p>
          </div>

          <div className="w-full sm:w-80 rounded-2xl border border-brass/35 bg-obsidian p-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-brass">XP ТӘЖІРИБЕ ШКАЛАСЫ</span>
              <span className="font-mono text-parchment">
                {profile.xp} / {profile.nextThreshold} XP
              </span>
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-obsidian-light">
              <div
                style={{ width: `${xpPercent}%` }}
                className="h-full rounded-full bg-gradient-to-r from-brass-dark via-brass to-brass-light transition-all"
              />
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-parchment-dim">
              <span>Жас оқырман</span>
              <span>Әдебиет зерттеушісі</span>
              <span>Абайтанушы</span>
            </div>
          </div>
        </div>

        {/* Бейджи достижений */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-brass/20 pt-5">
          {achievements.map((ach: any) => (
            <div
              key={ach.id}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                ach.earned
                  ? "border-brass bg-brass/15 text-parchment"
                  : "border-brass/15 bg-obsidian/50 text-parchment-dim opacity-65"
              }`}
            >
              <div
                className={`rounded-xl p-2.5 ${
                  ach.earned ? "bg-brass text-obsidian" : "bg-obsidian-light text-brass/50"
                }`}
              >
                <Award className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {locale === "kz" ? ach.title_kz : ach.title_ru}
                </div>
                <div className="text-xs">
                  {locale === "kz" ? ach.description_kz : ach.description_ru}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Сетка: Продолжить обучение + Шкалы прогресса + Персональные рекомендации */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 museum-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-parchment">
              {locale === "kz"
                ? "Оқуды жалғастыру және сабақ прогресі"
                : "Продолжить обучение и прогресс по урокам"}
            </h2>
            <Link
              href="/world"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-3.5 py-2 text-xs font-bold text-obsidian"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{locale === "kz" ? "3D Квестке өту" : "3D-квест Жидебай"}</span>
            </Link>
          </div>

          <div className="space-y-3">
            {progress.map((pr: any) => (
              <div
                key={pr.lesson_id}
                className="rounded-xl border border-brass/25 bg-obsidian/85 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-parchment text-sm sm:text-base">
                    {locale === "kz" ? pr.title_kz : pr.title_ru}
                  </div>
                  <span className="font-mono text-xs font-bold text-brass">
                    {pr.percent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian-light">
                  <div
                    style={{ width: `${pr.percent}%` }}
                    className="h-full bg-brass"
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <Link
                    href="/lessons"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brass hover:underline"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>
                      {pr.percent >= 100
                        ? locale === "kz"
                          ? "Қайта қарау"
                          : "Повторить урок"
                        : locale === "kz"
                        ? "Сабақты жалғастыру"
                        : "Продолжить урок"}
                    </span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Избранные цитаты / экспонаты и персональные рекомендации */}
        <div className="lg:col-span-5 space-y-6">
          <div className="museum-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-brass">
              <AlertCircle className="h-4 w-4" />
              <h3 className="font-serif text-xl font-bold text-parchment">
                {locale === "kz"
                  ? "Қателер бойынша жеке ұсыныстар"
                  : "Персональные рекомендации по темам"}
              </h3>
            </div>
            {recommendations.length > 0 ? (
              recommendations.map((topic: string, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-brass/30 bg-obsidian p-3 text-xs text-parchment"
                >
                  <span>{topic}</span>
                  <Link
                    href="/library/abai-zholy"
                    className="shrink-0 font-semibold text-brass hover:underline"
                  >
                    <BookOpen className="inline h-3.5 w-3.5 mr-1" />
                    {locale === "kz" ? "Оқу" : "Читать"}
                  </Link>
                </div>
              ))
            ) : (
              <p className="text-xs text-emerald-300">
                {locale === "kz"
                  ? "Қазіргі таңда қателескен тақырыптар жоқ!"
                  : "Все пройденные темы усвоены без ошибок!"}
              </p>
            )}
          </div>

          <div className="museum-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-brass">
              <Bookmark className="h-4 w-4" />
              <h3 className="font-serif text-xl font-bold text-parchment">
                {locale === "kz"
                  ? "Таңдаулы үзінділер мен экспонаттар"
                  : "Избранные фрагменты и экспонаты"}
              </h3>
            </div>
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {(profile.bookmarks || []).map((bm: any) => (
                <Link
                  key={bm.id}
                  href={bm.url || "/library"}
                  className="block rounded-xl border border-brass/20 bg-obsidian/80 p-3 hover:border-brass transition-colors"
                >
                  <div className="text-xs font-semibold text-brass">
                    {bm.title}
                  </div>
                  <div className="mt-1 text-xs italic text-parchment-muted">
                    {bm.text}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Журнал оценок, история тестов и архив написанных эссе */}
      <div className="museum-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-brass">
          <FileText className="h-5 w-5" />
          <h2 className="font-serif text-2xl font-bold text-parchment">
            {locale === "kz"
              ? "Бағалар журналы және жазылған эсселер мұрағаты"
              : "Журнал оценок, история тестов и рецензии на эссе"}
          </h2>
        </div>

        <div className="space-y-3">
          {submissions.map((s: any) => (
            <div
              key={s.id}
              className="rounded-2xl border border-brass/25 bg-obsidian/90 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-parchment">
                  {locale === "kz" ? s.quiz_title_kz : s.quiz_title_ru}
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brass/20 px-3 py-0.5 font-mono text-xs font-bold text-brass-light">
                    Автотест: {s.score}%
                  </span>
                  {s.teacher_grade !== null && s.teacher_grade !== undefined && (
                    <span className="rounded-full bg-emerald-steppe px-3 py-0.5 font-mono text-xs font-bold text-parchment">
                      {locale === "kz" ? "Мұғалім бағасы" : "Оценка учителя"}: {s.teacher_grade}/100
                    </span>
                  )}
                </div>
              </div>

              {s.essayText && (
                <div className="rounded-xl bg-obsidian-light p-3 text-xs text-parchment-muted">
                  <span className="font-semibold text-brass">Эссе: </span>
                  {s.essayText}
                </div>
              )}

              {s.ai_feedback && (
                <div className="text-xs text-brass-light">{s.ai_feedback}</div>
              )}

              {s.teacher_feedback && (
                <div className="rounded-xl border-l-2 border-emerald-400 bg-emerald-steppe/25 p-2.5 text-xs text-parchment">
                  <span className="font-bold">
                    {locale === "kz" ? "Мұғалім пікірі: " : "Комментарий учителя: "}
                  </span>
                  {s.teacher_feedback}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
