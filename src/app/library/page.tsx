"use client";

import { fetchPublicContent } from "@/lib/browser/visitor";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { OrnamentDivider } from "@/components/layout/OrnamentDivider";

interface CatalogWork {
  id: string;
  slug: string;
  title_kz: string;
  title_ru: string;
  genre_kz: string;
  genre_ru: string;
  year_written: string;
  grade: number;
  is_full_mvp: boolean;
  goso_goals: { code: string; kz: string[]; ru: string[] };
  summary: { kz: string; ru: string };
}

export default function LibraryCatalogPage() {
  const { locale } = useApp();
  const [works, setWorks] = useState<CatalogWork[]>([]);
  const [gradeFilter, setGradeFilter] = useState<number | "all">("all");

  useEffect(() => {
    fetchPublicContent("/api/works")
      .then((r) => r.json())
      .then((d) => setWorks(d.works || []))
      .catch(() => {});
  }, []);

  const filtered =
    gradeFilter === "all"
      ? works
      : works.filter((w) => w.grade === gradeFilter);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="text-xs uppercase tracking-[0.28em] text-brass">
          ҚР МЖМБС БАҒДАРЛАМАСЫ • 7–11 СЫНЫП
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-bold text-parchment">
          {locale === "kz"
            ? "Мұхтар Әуезовтің цифрлық кітапханасы"
            : "Цифровая библиотека произведений М. Ауэзова"}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-parchment-muted">
          {locale === "kz"
            ? "Әр туындының оқу паспорты, жазылу тарихы, кейіпкерлер жүйесі, әдеби талдауы және көнерген сөздер сөздігі мен аудиооқылымы бар парақталмалы ридер."
            : "Паспорта произведений по ГОСО РК, история создания, полный идейно-композиционный анализ и ридер с реалистичным перелистыванием страниц."}
        </p>
      </div>

      <OrnamentDivider variant="koshkar" />

      {/* Фильтр по классам школьной программы */}
      <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
        {(["all", 7, 8, 9, 10, 11] as const).map((gr) => (
          <button
            key={String(gr)}
            type="button"
            onClick={() => setGradeFilter(gr)}
            className={`rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              gradeFilter === gr
                ? "border-brass bg-brass text-obsidian"
                : "border-brass/30 bg-obsidian-light text-parchment-muted hover:border-brass/60"
            }`}
          >
            {gr === "all"
              ? locale === "kz"
                ? "Барлық сыныптар (6 туынды)"
                : "Все классы (6 произведений)"
              : locale === "kz"
              ? `${gr}-сынып`
              : `${gr} класс`}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((w) => (
          <Link
            key={w.id}
            href={`/library/${w.slug}`}
            className="museum-card museum-card-hover group flex flex-col justify-between rounded-2xl p-6"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-brass/40 bg-brass/15 px-3 py-1 text-xs font-semibold text-brass-light">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {w.grade}-{locale === "kz" ? "сынып" : "класс"}
                </span>

                {w.is_full_mvp ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-steppe px-2.5 py-1 text-[11px] font-semibold text-parchment">
                    <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                    {locale === "kz" ? "Толық ридер + аудио" : "Полный модуль MVP 1.0"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-terracotta bg-terracotta/25 px-2.5 py-1 text-[11px] text-parchment-muted">
                    <Sparkles className="h-3 w-3 text-brass" />
                    {locale === "kz" ? "Паспорт + талдау" : "Паспорт + анализ"}
                  </span>
                )}
              </div>

              <h2 className="mt-4 font-serif text-2xl font-bold text-parchment group-hover:text-brass transition-colors">
                {locale === "kz" ? w.title_kz : w.title_ru}
              </h2>
              <div className="mt-1 text-xs text-brass/85">
                {locale === "kz" ? w.genre_kz : w.genre_ru} • {w.year_written}
              </div>

              <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-parchment-muted">
                {locale === "kz" ? w.summary.kz : w.summary.ru}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-brass/15 pt-4 text-xs">
              <span className="font-mono text-parchment-dim">
                {w.goso_goals?.code?.split(" ")[0]}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-brass">
                <BookOpen className="h-3.5 w-3.5" />
                {locale === "kz" ? "Шығарманы ашу" : "Открыть паспорт и ридер"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
