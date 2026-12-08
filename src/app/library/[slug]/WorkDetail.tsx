"use client";

import { fetchPublicContent } from "@/lib/browser/visitor";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
  Sparkles
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { CharacterEntity, WorkEntity } from "@/types/platform";
import { FlipBookReader } from "@/components/reader/FlipBookReader";
import { CharacterForceGraph } from "@/components/lessons/CharacterForceGraph";
import { OrnamentDivider } from "@/components/layout/OrnamentDivider";
import { lessonReading } from "@/lib/lessons/reading-sources";

export default function WorkDetailPage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const initialPage = Number(searchParams.get("page") || "1");

  const { locale } = useApp();
  const [work, setWork] = useState<WorkEntity | null>(null);
  const [characters, setCharacters] = useState<CharacterEntity[]>([]);
  const [tab, setTab] = useState<"reader" | "analysis" | "characters">("reader");

  useEffect(() => {
    if (!params?.slug) return;
    fetchPublicContent(`/api/works?slug=${encodeURIComponent(params.slug)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.work) {
          setWork(d.work);
          if (!d.work.chapters || d.work.chapters.length === 0) {
            setTab("analysis");
          }
        }
        setCharacters(d.characters || []);
      })
      .catch(() => {});
  }, [params?.slug]);

  if (!work) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-parchment-muted">
        Жүктелуде... / Загрузка произведения...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Link
        href="/library"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brass hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{locale === "kz" ? "Кітапхана каталогына оралу" : "Назад в каталог библиотеки"}</span>
      </Link>

      {/* Паспорт произведения по ГОСО РК */}
      <div className="mt-4 museum-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-brass px-3 py-1 font-bold text-obsidian">
                {work.grade}-{locale === "kz" ? "сынып" : "класс"}
              </span>
              <span className="rounded-full border border-brass/40 bg-obsidian px-3 py-1 text-brass-light">
                {locale === "kz" ? work.genre_kz : work.genre_ru}
              </span>
              <span className="rounded-full border border-brass/25 px-3 py-1 font-mono text-parchment-muted">
                {work.year_written}
              </span>
            </div>

            <h1 className="mt-3 font-serif text-3xl sm:text-5xl font-bold text-parchment">
              {locale === "kz" ? work.title_kz : work.title_ru}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {work.slug === "abai-zholy" && (
              <Link
                href="/world"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2.5 text-xs sm:text-sm font-bold text-obsidian shadow-brassGlow"
              >
                <Compass className="h-4 w-4" />
                <span>
                  {locale === "kz"
                    ? "3D Жидебай ауылына кіру"
                    : "Войти в 3D-аул романа"}
                </span>
              </Link>
            )}
            {lessonReading[work.id] && <Link
              href={`/lessons?work=${encodeURIComponent(work.id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brass/50 bg-obsidian-light px-4 py-2.5 text-xs sm:text-sm font-semibold text-brass-light hover:bg-brass/15"
            >
              <GraduationCap className="h-4 w-4" />
              <span>
                {locale === "kz" ? "Интерактивті сабаққа өту" : "Мультимедийный урок"}
              </span>
            </Link>}
          </div>
        </div>

        {/* Цели обучения ГОСО РК */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 border-t border-brass/20 pt-5">
          <div className="lg:col-span-7">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-brass">
              {locale === "kz"
                ? "Жазылу тарихы және тарихи негізі"
                : "История создания и реальная историческая основа"}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed text-parchment-muted">
              {locale === "kz" ? work.history.kz : work.history.ru}
            </p>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-emerald-light/40 bg-emerald-steppe/25 p-4">
            <div className="text-xs font-mono font-semibold text-brass-light">
              {work.goso_goals.code}
            </div>
            <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-parchment">
              {(locale === "kz" ? work.goso_goals.kz : work.goso_goals.ru).map(
                (goal, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brass shrink-0" />
                    <span>{goal}</span>
                  </li>
                )
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Вкладки разделов произведения */}
      <div className="mt-8 flex flex-wrap gap-2">
        {work.chapters.length > 0 && (
          <button
            type="button"
            onClick={() => setTab("reader")}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
              tab === "reader"
                ? "bg-brass text-obsidian"
                : "museum-card text-parchment-muted hover:text-parchment"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>
              {locale === "kz"
                ? "Оқу мазмұндамасы"
                : "Учебный пересказ"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab("analysis")}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
            tab === "analysis"
              ? "bg-brass text-obsidian"
              : "museum-card text-parchment-muted hover:text-parchment"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>
            {locale === "kz"
              ? "Қысқаша мазмұны және әдеби талдау"
              : "Краткое содержание и литературный анализ"}
          </span>
        </button>

        {characters.length > 0 && (
          <button
            type="button"
            onClick={() => setTab("characters")}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
              tab === "characters"
                ? "bg-brass text-obsidian"
                : "museum-card text-parchment-muted hover:text-parchment"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {locale === "kz"
                ? `Кейіпкерлер жүйесі (${characters.length})`
                : `Персонажи и связи (${characters.length})`}
            </span>
          </button>
        )}
      </div>

      <div className="mt-6">
        {tab === "reader" && work.chapters.length > 0 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-brass/30 bg-obsidian-light px-4 py-3 text-sm text-parchment-muted">
              <p>{locale === "kz" ? "Бұл беттерде шығарма оқиғалары оқу үшін ықшамдалып баяндалған. Дәйексөзді түпнұсқадан алыңыз." : "Здесь события произведения пересказаны в сокращении. Для цитирования используйте авторский текст."}</p>
              {lessonReading[work.id] && (
                <a href={lessonReading[work.id].url} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-brass-light underline">
                  {lessonReading[work.id].edition?.[locale] ?? (locale === "kz" ? "Түпнұсқа мәтінді оқу" : "Читать оригинал на казахском")}
                </a>
              )}
            </div>
            <FlipBookReader
              workTitle={locale === "kz" ? work.title_kz : work.title_ru}
              workSlug={work.slug}
              pages={work.chapters}
              glossary={work.glossary}
              locale={locale}
              initialPage={initialPage}
            />
          </div>
        )}

        {tab === "analysis" && (
          <div className="space-y-6">
            <div className="museum-card rounded-2xl p-6">
              <h3 className="font-serif text-2xl font-bold text-brass">
                {locale === "kz" ? "Мазмұны мен сюжеттік желісі" : "Сюжет и содержание"}
              </h3>
              <p className="mt-2 text-base leading-relaxed text-parchment">
                {locale === "kz" ? work.summary.kz : work.summary.ru}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="museum-card rounded-2xl p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-brass">
                  {locale === "kz" ? "Тақырыбы" : "Тема произведения"}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-parchment">
                  {locale === "kz"
                    ? work.analysis.theme.kz
                    : work.analysis.theme.ru}
                </p>
              </div>
              <div className="museum-card rounded-2xl p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-brass">
                  {locale === "kz" ? "Идеясы" : "Авторская идея"}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-parchment">
                  {locale === "kz" ? work.analysis.idea.kz : work.analysis.idea.ru}
                </p>
              </div>
              <div className="museum-card rounded-2xl p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-brass">
                  {locale === "kz" ? "Композициясы" : "Композиция"}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-parchment">
                  {locale === "kz"
                    ? work.analysis.composition.kz
                    : work.analysis.composition.ru}
                </p>
              </div>
            </div>

            {work.analysis.devices?.length > 0 && (
              <div className="museum-card rounded-2xl p-6">
                <h3 className="font-serif text-2xl font-bold text-parchment mb-4">
                  {locale === "kz"
                    ? "Көркемдік бейнелеу құралдары"
                    : "Художественные приёмы и поэтика"}
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {work.analysis.devices.map((dev, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-brass/25 bg-obsidian/80 p-4"
                    >
                      <div className="font-semibold text-brass">
                        {locale === "kz" ? dev.name_kz : dev.name_ru}
                      </div>
                      <p className="mt-1 text-sm text-parchment-muted">
                        {locale === "kz" ? dev.example_kz : dev.example_ru}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "characters" && characters.length > 0 && (
          <CharacterForceGraph characters={characters} locale={locale} />
        )}
      </div>

      <OrnamentDivider variant="tuyetaban" className="mt-10" />
    </div>
  );
}
