"use client";

import React, { useCallback, useRef, useState } from "react";
import {
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  Volume2
} from "lucide-react";
import { GlossaryItem, Locale, ReaderPage } from "@/types/platform";

interface FlipBookReaderProps {
  workTitle: string;
  workSlug: string;
  pages: ReaderPage[];
  glossary: GlossaryItem[];
  locale: Locale;
  initialPage?: number;
}

export function FlipBookReader({
  workTitle,
  workSlug,
  pages,
  glossary,
  locale,
  initialPage = 1
}: FlipBookReaderProps) {
  const [pageIdx, setPageIdx] = useState(
    Math.max(0, Math.min(pages.length - 1, initialPage - 1))
  );
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [activeTerm, setActiveTerm] = useState<GlossaryItem | null>(null);
  const [speed, setSpeed] = useState<0.75 | 1.0 | 1.25>(1.0);
  const [speaking, setSpeaking] = useState(false);
  const [savedQuoteToast, setSavedQuoteToast] = useState(false);

  const touchStartX = useRef<number | null>(null);

  // Реалистичный звук перелистывания старой книжной страницы (Web Audio API filtered noise)
  const playPaperRustle = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.16;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1850;
      filter.Q.value = 0.8;

      noise.connect(filter);
      filter.connect(ctx.destination);
      noise.start();
    } catch {
      // ignore if autoplay restricted
    }
  }, []);

  const stopNarration = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const flipTo = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= pages.length || nextIdx === pageIdx) return;
      stopNarration();
      setActiveTerm(null);
      setFlipDirection(nextIdx > pageIdx ? "next" : "prev");
      playPaperRustle();
      setTimeout(() => {
        setPageIdx(nextIdx);
        setFlipDirection(null);
      }, 240);
    },
    [pageIdx, pages.length, playPaperRustle, stopNarration]
  );

  const currentPage = pages[pageIdx];
  if (!currentPage) return null;

  const pageText =
    locale === "kz" ? currentPage.content_kz : currentPage.content_ru;
  const chapterTitle =
    locale === "kz"
      ? currentPage.chapterTitle_kz
      : currentPage.chapterTitle_ru;

  const toggleAudioNarration = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      stopNarration();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(pageText);
    utter.lang = locale === "kz" ? "kk-KZ" : "ru-RU";
    utter.rate = speed;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSaveQuote = async () => {
    const selected =
      typeof window !== "undefined"
        ? window.getSelection()?.toString().trim()
        : "";
    const passageToSave =
      selected && selected.length > 8
        ? selected
        : `${pageText.slice(0, 145)}…`;

    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "quote",
        title: `${workTitle} · ${locale === "kz" ? "Оқу мазмұндамасы" : "Учебный пересказ"} · ${chapterTitle}`,
        text: passageToSave,
        url: `/library/${workSlug}?page=${currentPage.pageNumber}`
      })
    });
    setSavedQuoteToast(true);
    setTimeout(() => setSavedQuoteToast(false), 2600);
  };

  // Подсветка устаревших слов (көнерген сөздер) прямо в тексте страницы
  const renderAnnotatedText = (text: string) => {
    if (!glossary.length) return text;
    const escapedTerms = glossary.map((g) =>
      g.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const regex = new RegExp(`(${escapedTerms.join("|")}[а-яәғқңөұүһі]*)`, "gi");
    const parts = text.split(regex);

    return parts.map((part, idx) => {
      const matched = glossary.find((g) =>
        part.toLowerCase().startsWith(g.term.toLowerCase())
      );
      if (!matched) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => setActiveTerm(matched)}
          className="inline border-b-2 border-dashed border-brass text-brass-light hover:bg-brass/15 px-0.5 rounded transition-colors font-medium"
          title={locale === "kz" ? "Көнерген сөз мағынасы" : "Толкование архаизма"}
        >
          {part}
        </button>
      );
    });
  };

  return (
    <div className="space-y-4">
      {/* Верхняя панель управления ридером: Аудиоозвучка 0.75x/1.0x/1.25x + Сохранение цитаты */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brass/30 bg-obsidian-light px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAudioNarration}
            className="inline-flex items-center gap-2 rounded-xl bg-brass px-3.5 py-2 text-xs font-bold text-obsidian hover:bg-brass-light transition-colors"
          >
            {speaking ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <Volume2 className="h-3.5 w-3.5" />
            <span>
              {speaking
                ? locale === "kz"
                  ? "Тоқтату"
                  : "Пауза озвучки"
                : locale === "kz"
                ? "Аудиооқылым"
                : "Озвучить страницу"}
            </span>
          </button>

          <div className="inline-flex items-center rounded-xl border border-brass/30 bg-obsidian p-0.5 text-xs">
            {([0.75, 1.0, 1.25] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded-lg px-2.5 py-1 font-mono transition-colors ${
                  speed === s
                    ? "bg-brass/25 text-brass-light font-semibold"
                    : "text-parchment-muted hover:text-parchment"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" && <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveQuote}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass/45 bg-brass/10 px-3.5 py-2 text-xs font-semibold text-brass-light hover:bg-brass/20 transition-colors"
          >
            {savedQuoteToast ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {locale === "kz"
                    ? "Кабинетке сақталды!"
                    : "Сохранено в Избранное!"}
                </span>
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>
                  {locale === "kz"
                    ? "Үзіндіні сақтау"
                    : "Сохранить фрагмент пересказа"}
                </span>
              </>
            )}
          </button>
        </div>}
      </div>

      {/* Книжный разворот с реалистичной 3D-анимацией перелистывания и поддержкой свайпов */}
      <div
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          if (dx < -45) flipTo(pageIdx + 1);
          if (dx > 45) flipTo(pageIdx - 1);
          touchStartX.current = null;
        }}
        style={{ perspective: "1600px" }}
        className="relative select-text rounded-3xl border-2 border-brass/45 bg-gradient-to-br from-[#232119] via-[#1B1A14] to-[#151610] p-6 sm:p-10 shadow-museum overflow-hidden"
      >
        {/* Корешок и тень книжного переплёта */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/55 to-transparent" />

        <div
          className="transition-all duration-300 ease-out origin-left"
          style={{
            transform:
              flipDirection === "next"
                ? "rotateY(-22deg) scale(0.985)"
                : flipDirection === "prev"
                ? "rotateY(18deg) scale(0.985)"
                : "rotateY(0deg) scale(1)",
            opacity: flipDirection ? 0.55 : 1
          }}
        >
          <div className="flex items-center justify-between border-b border-brass/20 pb-3 text-xs text-brass">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <BookOpen className="h-3.5 w-3.5" />
              {chapterTitle}
            </span>
            <span className="font-mono">
              {locale === "kz" ? "Бет" : "Стр."} {pageIdx + 1} / {pages.length}
            </span>
          </div>

          <p className="mt-6 font-serif text-xl sm:text-2xl leading-[1.85] text-parchment tracking-wide">
            {renderAnnotatedText(pageText)}
          </p>

          {/* Подсказка словаря көнерген сөздер */}
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-brass/15 pt-4 text-xs text-parchment-dim">
            <HelpCircle className="h-3.5 w-3.5 text-brass" />
            <span>
              {locale === "kz"
                ? "Асты сызылған көнерген сөзді басып, түсіндірме сөздікті ашыңыз (немесе төменнен таңдаңыз):"
                : "Нажмите на подчёркнутое старинное слово в тексте для открытия толкового словаря:"}
            </span>
            {glossary.map((g) => (
              <button
                key={g.term}
                type="button"
                onClick={() => setActiveTerm(g)}
                className="rounded-full border border-brass/30 bg-obsidian px-2.5 py-0.5 text-brass-light hover:border-brass"
              >
                {g.term}
              </button>
            ))}
          </div>
        </div>

        {/* Всплывающая карточка толкового словаря көнерген сөздер */}
        {activeTerm && (
          <div className="mt-4 rounded-2xl border border-brass bg-obsidian/95 p-4 shadow-brassGlow">
            <div className="flex items-center justify-between">
              <div className="font-serif text-lg font-bold text-brass">
                Көнерген сөз: «{activeTerm.term}»
              </div>
              <button
                type="button"
                onClick={() => setActiveTerm(null)}
                className="text-xs text-parchment-muted hover:text-parchment"
              >
                ✕
              </button>
            </div>
            <p className="mt-1 text-sm text-parchment">
              {locale === "kz" ? activeTerm.meaning_kz : activeTerm.meaning_ru}
            </p>
          </div>
        )}

        {/* Кнопки перелистывания страниц */}
        <div className="mt-7 flex items-center justify-between">
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => flipTo(pageIdx - 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass/40 bg-obsidian px-4 py-2.5 text-xs sm:text-sm font-semibold text-parchment disabled:opacity-35 hover:border-brass transition-colors"
          >
            <ChevronLeft className="h-4 w-4 text-brass" />
            <span>{locale === "kz" ? "Алдыңғы бет" : "Предыдущая страница"}</span>
          </button>

          <span className="hidden sm:inline text-xs text-parchment-dim">
            {locale === "kz"
              ? "Свайп немесе батырма арқылы парақтаңыз"
              : "Листайте кнопками или свайпом"}
          </span>

          <button
            type="button"
            disabled={pageIdx >= pages.length - 1}
            onClick={() => flipTo(pageIdx + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2.5 text-xs sm:text-sm font-bold text-obsidian disabled:opacity-35 hover:bg-brass-light transition-colors"
          >
            <span>{locale === "kz" ? "Келесі бет" : "Следующая страница"}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
