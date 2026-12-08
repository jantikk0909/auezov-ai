"use client";

import Link from "next/link";
import { BookOpen, ClipboardCheck, Landmark, MapPinned, Play } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { juryQuizHref } from "@/lib/qr/defense";

const sections = [
  {
    href: "/museum?room=abai-zholy-hall",
    icon: Landmark,
    kz: { title: "3D музей", description: "«Абай жолы» залындағы қолжазбаны ашыңыз." },
    ru: { title: "3D-музей", description: "Рассмотрите рукопись в зале «Путь Абая»." }
  },
  {
    href: "/map",
    icon: MapPinned,
    kz: { title: "Цифрлық карта", description: "Абайдың ауылға қайту жолын төрт аялдамамен өтіңіз." },
    ru: { title: "Цифровая карта", description: "Пройдите четыре остановки на пути Абая домой." }
  },
  {
    href: "/lessons?stage=3",
    icon: Play,
    kz: { title: "«Қайтқанда» бейнесабағы", description: "Бейнені көріңіз, аудио тыңдаңыз және оқиғаларды реттеңіз." },
    ru: { title: "Видеоурок «Қайтқанда»", description: "Посмотрите ролик, послушайте аудио и восстановите порядок событий." }
  },
  {
    href: juryQuizHref,
    icon: ClipboardCheck,
    kz: { title: "Қазыларға арналған блиц", description: "Екі сұраққа жауап беріп, нәтижеңізді бірден көріңіз." },
    ru: { title: "Блиц для жюри", description: "Ответьте на два вопроса и сразу узнайте результат." }
  }
];

export default function JuryPage() {
  const { locale } = useApp();
  const kz = locale === "kz";

  return (
    <div className="jury-guide">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="mb-6 sm:mb-8">
          <p className="mb-2 text-sm font-semibold text-brass-light">Әуезов әлемі</p>
          <h1 className="font-serif text-4xl font-bold leading-tight text-parchment sm:text-6xl">
            {kz ? "Қорғау бағыты" : "Маршрут для зрителей"}
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-parchment-muted">
            {kz ? "Көрсетіліммен бірге «Абай жолы» әлемін зерттеңіз. Соңында екі сұраққа жауап беріңіз." : "Откройте мир «Пути Абая» вместе с ведущими и ответьте на два вопроса в конце."}
          </p>
        </header>
        <ol className="grid gap-3 sm:grid-cols-2">
          {sections.map(({ href, icon: Icon, ...labels }, index) => (
            <li key={href}>
              <Link href={href} className={`jury-guide-card ${href === juryQuizHref ? "jury-guide-action" : ""}`}>
                <div className="jury-guide-icon"><Icon size={21} aria-hidden="true" /></div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-snug">{labels[locale].title}</h2>
                  <p className="mt-1 text-sm leading-relaxed">{labels[locale].description}</p>
                </div>
                <span className="jury-guide-step" aria-hidden="true">{index + 1}</span>
              </Link>
            </li>
          ))}
        </ol>
        <Link href="/library/abai-zholy?page=1" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brass-light underline underline-offset-4">
          <BookOpen size={18} />{kz ? "«Абай жолын» оқу" : "Читать «Путь Абая»"}
        </Link>
      </div>
    </div>
  );
}
