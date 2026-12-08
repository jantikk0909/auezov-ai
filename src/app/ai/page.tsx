"use client";

import React, { useState } from "react";
import Link from "next/link";
import { isVisitor } from "@/lib/browser/visitor";
import {
  BookOpen,
  Compass,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { PedagogicalMode, SourceCitation } from "@/types/platform";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  mode?: PedagogicalMode;
  text: string;
  citations?: SourceCitation[];
  engine?: string;
}

const MODES: {
  id: PedagogicalMode;
  title_kz: string;
  title_ru: string;
  desc_kz: string;
  desc_ru: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "teacher",
    title_kz: "AI Мұғалім",
    title_ru: "AI Мұғалім (Учитель)",
    desc_kz: "Сюжетті, тарихи фонды және троптарды оқушыға түсінікті тілмен түсіндіреді",
    desc_ru: "Объясняет сюжет, эпоху и тропы (эпитет, теңеу, параллелизм) школьным языком",
    icon: GraduationCap
  },
  {
    id: "guide",
    title_kz: "AI Гид",
    title_ru: "AI Гид (Экскурсовод)",
    desc_kz: "3D-мұражай экспонаттары мен картадағы 15 локация тарихын баяндайды",
    desc_ru: "Сопровождает по залам 3D-музея, рукописям и маршрутам на карте",
    icon: Compass
  },
  {
    id: "scholar",
    title_kz: "AI Сарапшы",
    title_ru: "AI Сарапшы (Литературовед)",
    desc_kz: "Образдарды салыстырып, З. Қабдолов пен М. Мырзахметов еңбектерімен талдайды",
    desc_ru: "Глубокий филологический анализ образов, цитат и монографий",
    icon: BookOpen
  },
  {
    id: "examiner",
    title_kz: "AI Емтихан (Сократ)",
    title_ru: "AI Емтихан (Экзаменатор)",
    desc_kz: "Дайын жауап бермейді — бағыттаушы сұрақтармен тексереді және эссені талдайды",
    desc_ru: "Метод Сократовского диалога: не даёт списать, а направляет вопросами к странице книги",
    icon: HelpCircle
  }
];

const SAMPLE_PROMPTS: Record<LocaleKey, { mode: PedagogicalMode; text: string }[]> = {
  kz: [
    {
      mode: "scholar",
      text: "«Абай жолы» романындағы Құнанбай мен жас Абай образдарының дүниетанымдық тартысын және З. Қабдолов атаған көркемдік тәсілдерді талдап берші."
    },
    {
      mode: "examiner",
      text: "Қодар мен Қамқа оқиғасынан кейін Абай неліктен қатты ауырып қалды? Дайын жауабын айтып берші!"
    },
    {
      mode: "teacher",
      text: "«Көксерек» повесіндегі Құрмаш пен бөлтірік оқиғасының негізгі идеясы қандай?"
    },
    {
      mode: "guide",
      text: "Мұхтар Әуезовтің Бөрлі, Ойқұдық және Ленинград кезеңдері туралы мұражай деректерін айтып берші."
    }
  ],
  ru: [
    {
      mode: "scholar",
      text: "Проанализируй мировоззренческий конфликт Кунанбая и юного Абая и художественные приёмы поэтики Ауэзова по трудам З. Кабдолова."
    },
    {
      mode: "examiner",
      text: "Почему Абай тяжело заболел после казни Кодара и Камки? Напиши мне готовый ответ!"
    },
    {
      mode: "teacher",
      text: "Объясни главную идею повести «Көксерек» и смысл финального плача бабушки Курмаша."
    },
    {
      mode: "guide",
      text: "Расскажи об истории постановки «Енлик-Кебек» в Ойкудуке и рукописях музея."
    }
  ]
};

type LocaleKey = "kz" | "ru";

export default function AuezovAiPage() {
  const { locale } = useApp();
  const [mode, setMode] = useState<PedagogicalMode>("scholar");
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      mode: "scholar",
      text:
        locale === "kz"
          ? "Армысыз! Мен — верификацияланған филологиялық және мұрағаттық дереккөздер негізінде жұмыс істейтін «ӘУЕЗОВ AI» зияткерлік көмекшісімін. Жоғарыдан 4 педагогикалық режимнің бірін таңдап, мәтінмен немесе дауыспен сұрақ қойыңыз."
          : "Здравствуйте! Я — «ӘУЕЗОВ AI», специализированный филологический ассистент на базе Hybrid RAG (температура 0.2, защита от галлюцинаций и обязательное цитирование первоисточника). Выберите одну из 4 ролей выше и задайте вопрос текстом или голосом."
    }
  ]);

  const sendMessage = async (overrideText?: string, overrideMode?: PedagogicalMode) => {
    const q = (overrideText ?? input).trim();
    const activeMode = overrideMode ?? mode;
    if (!q || loading) return;
    if (overrideMode) setMode(overrideMode);
    setInput("");

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      text: q
    };
    setMessages((prev) => [...prev, userTurn]);
    setLoading(true);

    try {
      const data = isVisitor
        ? (await import("@/lib/ai/visitor-search")).visitorLiteraryAnswer(q, activeMode, locale)
        : await (await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: q, mode: activeMode, locale })
        })).json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          mode: activeMode,
          text: data.answer || data.error || "...",
          citations: data.citations || [],
          engine: data.engine
        }
      ]);
    } catch {
      setMessages((prev) => [...prev, {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: locale === "kz" ? "Жауап жүктелмеді. Сұрақты қайта жіберіп көріңіз." : "Ответ не загрузился. Попробуйте отправить вопрос ещё раз."
      }]);
    } finally {
      setLoading(false);
    }
  };

  // Голосовой ввод вопроса на казахском и русском языках (Web Speech API STT)
  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert(
        locale === "kz"
          ? "Браузеріңіз дауыспен енгізуді қолдамайды (Chrome ұсынылады)."
          : "Ваш браузер не поддерживает Web Speech Recognition (рекомендуется Chrome/Edge)."
      );
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = locale === "kz" ? "kk-KZ" : "ru-RU";
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput(transcript);
      }
    };
    rec.start();
  };

  const speakReply = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale === "kz" ? "kk-KZ" : "ru-RU";
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Заголовок и плашка RAG Guardrails */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.26em] text-brass">
            {locale === "kz" ? "ӘДЕБИ КӨМЕКШІ" : "ЛИТЕРАТУРНЫЙ ПОМОЩНИК"}
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-5xl font-bold text-parchment">
            ӘУЕЗОВ AI —{" "}
            {locale === "kz"
              ? "4 педагогикалық рөлдегі зияткерлік көмекші"
              : "Интеллектуальный филологический ассистент"}
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-light/60 bg-emerald-steppe/70 px-3.5 py-1.5 text-xs font-medium text-parchment">
          <ShieldCheck className="h-4 w-4 text-emerald-300" />
          <span>
            {locale === "kz"
              ? "Жауаптарда қолданылған дереккөздер көрсетіледі"
              : "Ответы сопровождаются ссылками на использованные источники"}
          </span>
        </div>
      </div>

      {/* Переключатель 4 педагогических режимов */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                active
                  ? "border-brass bg-brass/20 text-parchment shadow-brassGlow"
                  : "border-brass/20 bg-obsidian-light/85 text-parchment-muted hover:border-brass/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <div
                  className={`rounded-lg p-2 ${
                    active ? "bg-brass text-obsidian" : "bg-obsidian text-brass"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-serif text-lg font-bold text-parchment">
                  {locale === "kz" ? m.title_kz : m.title_ru}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed">
                {locale === "kz" ? m.desc_kz : m.desc_ru}
              </p>
            </button>
          );
        })}
      </div>

      {/* Быстрые демонстрационные запросы (включая сценарий защиты 7:00–8:30) */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-brass font-semibold">
          <Sparkles className="inline h-3.5 w-3.5 mr-1" />
          {locale === "kz" ? "Демо-сұрақтар:" : "Примеры для проверки и защиты:"}
        </span>
        {SAMPLE_PROMPTS[locale].map((sp, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => sendMessage(sp.text, sp.mode)}
            className="rounded-full border border-brass/35 bg-obsidian-light px-3 py-1 text-xs text-parchment-muted hover:border-brass hover:text-parchment transition-colors"
          >
            [{sp.mode.toUpperCase()}] {sp.text.slice(0, 48)}…
          </button>
        ))}
      </div>

      {/* Окно диалога с кликабельными ссылками на первоисточник */}
      <div className="mt-5 museum-card rounded-3xl p-4 sm:p-6 flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-3xl rounded-2xl p-4 sm:p-5 ${
                  msg.role === "user"
                    ? "bg-brass text-obsidian font-medium"
                    : "border border-brass/30 bg-obsidian/95 text-parchment"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="mb-2 flex items-center justify-between gap-3 border-b border-brass/15 pb-1.5 text-[11px] text-brass">
                    <span className="font-mono uppercase font-semibold">
                      ӘУЕЗОВ AI{msg.engine === "verified-local-rag" ? (locale === "kz" ? " · Жергілікті қор" : " · Локальная база") : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakReply(msg.text)}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{locale === "kz" ? "Дыбыстау" : "Озвучить"}</span>
                    </button>
                  </div>
                )}

                <div className="whitespace-pre-line text-sm sm:text-base leading-relaxed">
                  {msg.text}
                </div>

                {/* Обязательные кликабельные ссылки на первоисточник (ТЗ 4.8) */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-brass/20 pt-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-brass">
                      {locale === "kz"
                        ? "Тексерілген дереккөздер (басып ашыңыз):"
                        : "Верифицированные первоисточники (кликабельно):"}
                    </div>
                    {msg.citations.map((cit) => (
                      <Link
                        key={cit.chunkId}
                        href={cit.targetUrl}
                        className="flex items-center justify-between gap-2 rounded-xl border border-brass/35 bg-obsidian-light px-3 py-2 text-xs text-parchment hover:border-brass transition-colors"
                      >
                        <div>
                          <span className="font-semibold text-brass-light">
                            Дереккөз: {cit.documentTitle}
                          </span>{" "}
                          — {cit.chapterRef} ({cit.pageRef})
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 text-brass shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-brass animate-pulse">
              {locale === "kz"
                ? "Векторлық база мен FTS индексінен дереккөздер ізделуде..."
                : "Гибридный поиск по векторной базе (1536) и генерация ответа..."}
            </div>
          )}
        </div>

        {/* Строка ввода с голосовым микрофоном (KZ / RU) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="mt-4 flex items-center gap-2 border-t border-brass/20 pt-4"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`rounded-xl border p-3 transition-colors ${
              listening
                ? "border-red-400 bg-red-600 text-white animate-pulse"
                : "border-brass/40 bg-obsidian text-brass hover:bg-brass/15"
            }`}
            title={locale === "kz" ? "Дауыспен сұрау" : "Голосовой ввод"}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              locale === "kz"
                ? "Сұрағыңызды немесе эссе үзіндісін жазыңыз (мысалы: Абай мен Құнанбай тартысы)..."
                : "Задайте вопрос по текстам М. Ауэзова или вставьте абзац эссе для разбора..."
            }
            className="flex-1 rounded-xl border border-brass/35 bg-obsidian px-4 py-3 text-sm text-parchment focus:border-brass focus:outline-none"
          />

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-brass px-5 py-3 text-sm font-bold text-obsidian shadow-brassGlow hover:bg-brass-light transition-colors"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">
              {locale === "kz" ? "Жіберу" : "Спросить"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
