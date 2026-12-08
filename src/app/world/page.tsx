"use client";

import { isVisitor } from "@/lib/browser/visitor";
import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Award,
  CheckCircle2,
  Flame,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  Wind,
  X
} from "lucide-react";
import { SEED_WORLD_HOTSPOTS, SEED_WORLD_NPCS } from "@db/seed/museum-and-world";
import { useApp } from "@/components/providers/AppContext";
import { useWebGlAvailable } from "@/lib/browser/useWebGlAvailable";
import { WorldHotspot, WorldNpc } from "@/types/platform";
import { FactAuthenticityBadge } from "@/components/layout/OrnamentDivider";
import type { TimeOfDay } from "@/components/three/AulWorldScene3D";

const AulWorldScene3D = dynamic(
  () => import("@/components/three/AulWorldScene3D"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-2xl bg-obsidian-light text-sm text-brass">
        ХІХ ғасырдағы Жидебай ауылының 3D реконструкциясы жүктелуде...
      </div>
    )
  }
);

export default function WorldJourneyPage() {
  const { locale, liteMode, refreshUser } = useApp();
  const webGlAvailable = useWebGlAvailable(!liteMode);

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("sunset");
  const [ambientSoundOn, setAmbientSoundOn] = useState<boolean>(false);
  const [visitedHotspots, setVisitedHotspots] = useState<string[]>([]);
  const [talkedNpcs, setTalkedNpcs] = useState<string[]>([]);
  const [activeHotspot, setActiveHotspot] = useState<WorldHotspot | null>(null);
  const [activeNpc, setActiveNpc] = useState<WorldNpc | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string>("");
  const [questRewarded, setQuestRewarded] = useState<boolean>(false);

  const ambientCtxRef = useRef<AudioContext | null>(null);
  const ambientNodeRef = useRef<AudioBufferSourceNode | null>(null);

  // Звуковой ландшафт степи (ветер + мягкий треск костра ночью) на Web Audio API
  const stopAmbientSound = useCallback(() => {
    try {
      ambientNodeRef.current?.stop();
      ambientNodeRef.current?.disconnect();
      ambientNodeRef.current = null;
    } catch {}
    setAmbientSoundOn(false);
  }, []);

  const toggleAmbientSound = useCallback(() => {
    if (ambientSoundOn) {
      stopAmbientSound();
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!ambientCtxRef.current) ambientCtxRef.current = new AudioCtx();
      const ctx = ambientCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const seconds = 4;
      const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const crackle =
          timeOfDay === "night" && Math.random() > 0.9965
            ? (Math.random() * 2 - 1) * 0.45
            : 0;
        ch[i] = (Math.random() * 2 - 1) * 0.045 + crackle;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = timeOfDay === "night" ? 680 : 440;

      src.connect(filter);
      filter.connect(ctx.destination);
      src.start();
      ambientNodeRef.current = src;
      setAmbientSoundOn(true);
    } catch {}
  }, [ambientSoundOn, stopAmbientSound, timeOfDay]);

  useEffect(() => {
    return () => {
      try {
        ambientNodeRef.current?.stop();
      } catch {}
    };
  }, []);

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale === "kz" ? "kk-KZ" : "ru-RU";
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  };

  // Проверка завершения 5 шагов квеста (MVP 1.0 — квест из 5 шагов)
  const questSteps = [
    {
      id: "step-ethno",
      done: visitedHotspots.length >= 2,
      kz: "1. Киіз үй мен саятшылықтың кемінде 2 этнографиялық жәдігерін зерттеу",
      ru: "1. Изучить минимум 2 этнографических артефакта юрты и быта"
    },
    {
      id: "step-zere",
      done: talkedNpcs.includes("npc-zere"),
      kz: "2. Зере әжемен сөйлесіп, ру тартысының түпкі себебін білу",
      ru: "2. Побеседовать с бабушкой Зере о причинах родового спора"
    },
    {
      id: "step-ulzhan",
      done: talkedNpcs.includes("npc-ulzhan"),
      kz: "3. Ұлжан анадан шешендік пен жыршылар дәстүрін тыңдау",
      ru: "3. Узнать у матери Улжан о роли акынов в воспитании Абая"
    },
    {
      id: "step-abai",
      done: talkedNpcs.includes("npc-abai"),
      kz: "4. Жас Абайдың рухани таңдауымен танысу",
      ru: "4. Расспросить юного Абая о выборе пути просвещения"
    },
    {
      id: "step-kunanbai",
      done: talkedNpcs.includes("npc-kunanbai"),
      kz: "5. Құнанбай старшынның дәлелін тыңдап, екі дәуір қақтығысын түйіндеу",
      ru: "5. Выслушать старшину Кунанбая и сопоставить две эпохи"
    }
  ];

  const completedCount = questSteps.filter((s) => s.done).length;

  useEffect(() => {
    if (completedCount === 5 && !questRewarded) {
      setQuestRewarded(true);
      if (isVisitor) return;
      fetch("/api/world/complete", { method: "POST" })
        .then(() => refreshUser())
        .catch(() => {});
    }
  }, [completedCount, questRewarded, refreshUser]);

  const openHotspot = (hs: WorldHotspot) => {
    setActiveNpc(null);
    setActiveHotspot(hs);
    if (!visitedHotspots.includes(hs.id)) {
      setVisitedHotspots((prev) => [...prev, hs.id]);
    }
    speakText(locale === "kz" ? hs.ethnography_kz : hs.ethnography_ru);
  };

  const openNpc = (npc: WorldNpc) => {
    setActiveHotspot(null);
    setActiveNpc(npc);
    const firstNode = npc.nodes[0];
    setActiveNodeId(firstNode.id);
    if (!talkedNpcs.includes(npc.id)) {
      setTalkedNpcs((prev) => [...prev, npc.id]);
    }
    speakText(locale === "kz" ? firstNode.text_kz : firstNode.text_ru);
  };

  const currentNpcNode = activeNpc?.nodes.find((n) => n.id === activeNodeId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Шапка модуля + Постоянная маркировка достоверности (ТЗ 4.3) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.26em] text-brass">
            УНИКАЛДЫ МОДУЛЬ • «АБАЙ ЖОЛЫ» РОМАНЫНЫҢ 3D ӘЛЕМІ
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-5xl font-bold text-parchment">
            {locale === "kz"
              ? "Шығарма әлеміне саяхат: ХІХ ғасырдағы Жидебай ауылы"
              : "Шығарма әлеміне саяхат: Аул XIX века (Жидебай)"}
          </h1>
        </div>

        {/* Постоянный визуальный индикатор достоверности (#35483C vs #D1B078) */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brass/30 bg-obsidian-light p-2.5">
          <FactAuthenticityBadge type="historical" locale={locale} />
          <FactAuthenticityBadge type="literary_reconstruction" locale={locale} />
        </div>
      </div>

      {/* Панель управления временем суток и звуковым ландшафтом степи */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brass/35 bg-obsidian-light px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-brass mr-1">
            {locale === "kz" ? "Тәулік уақыты:" : "Время суток:"}
          </span>
          {(
            [
              { id: "dawn", kz: "Таң сәрі", ru: "Рассвет", icon: Sunrise },
              { id: "noon", kz: "Тал түс", ru: "Полдень", icon: Sun },
              { id: "sunset", kz: "Кешкі арай", ru: "Закат", icon: Sunset },
              { id: "night", kz: "Түнгі алау", ru: "Ночь у костра", icon: Moon }
            ] as const
          ).map((tm) => {
            const Icon = tm.icon;
            const active = timeOfDay === tm.id;
            return (
              <button
                key={tm.id}
                type="button"
                onClick={() => setTimeOfDay(tm.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border-brass bg-brass text-obsidian shadow-brassGlow"
                    : "border-brass/25 bg-obsidian text-parchment-muted hover:border-brass/60"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{locale === "kz" ? tm.kz : tm.ru}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleAmbientSound}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            ambientSoundOn
              ? "border-emerald-300 bg-emerald-steppe text-parchment"
              : "border-brass/35 bg-obsidian text-brass-light hover:bg-brass/15"
          }`}
        >
          {timeOfDay === "night" ? (
            <Flame className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Wind className="h-3.5 w-3.5 text-brass" />
          )}
          <span>
            {ambientSoundOn
              ? locale === "kz"
                ? "Дала мен от дыбысы қосулы"
                : "Звуки степи и костра включены"
              : locale === "kz"
              ? "Дала дыбысын қосу"
              : "Звуковой ландшафт степи"}
          </span>
        </button>
      </div>

      {/* Сетка: 3D-сцена аула + 5-шаговый сюжетный квест */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {webGlAvailable ? (
            <div className="relative h-[540px] sm:h-[600px] w-full rounded-3xl border border-brass/40 bg-obsidian overflow-hidden">
              <AulWorldScene3D
                timeOfDay={timeOfDay}
                hotspots={SEED_WORLD_HOTSPOTS}
                npcs={SEED_WORLD_NPCS}
                visitedHotspots={visitedHotspots}
                talkedNpcs={talkedNpcs}
                locale={locale}
                onSelectHotspot={openHotspot}
                onSelectNpc={openNpc}
              />
              <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-brass/35 bg-obsidian/85 px-3 py-1.5 text-[11px] text-parchment-muted">
                {locale === "kz"
                  ? "Тінтуірмен айналдырып, киіз үй бөлшектері (✦) мен кейіпкерлерді (💬) басыңыз"
                  : "Вращайте камеру и кликайте по маркерам юрты (✦) и персонажам (💬)"}
              </div>
            </div>
          ) : (
            /* 2D интерактивный режим при включённом Lite Mode */
            <div className="museum-card rounded-3xl p-6 space-y-5">
              <div className="text-xs font-mono uppercase text-brass">
                LITE 2D РЕЖИМІ • ЖИДЕБАЙ ЭТНОГРАФИЯСЫ ЖӘНЕ КЕЙІПКЕРЛЕР
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SEED_WORLD_HOTSPOTS.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => openHotspot(hs)}
                    className="rounded-xl border border-brass/35 bg-obsidian p-4 text-left hover:border-brass"
                  >
                    <div className="font-serif text-lg font-bold text-brass">
                      ✦ {locale === "kz" ? hs.title_kz : hs.title_ru}
                    </div>
                    <p className="mt-1 text-xs text-parchment-muted line-clamp-2">
                      {locale === "kz" ? hs.ethnography_kz : hs.ethnography_ru}
                    </p>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SEED_WORLD_NPCS.map((npc) => (
                  <button
                    key={npc.id}
                    type="button"
                    onClick={() => openNpc(npc)}
                    className="rounded-xl border border-brass/45 bg-brass/15 p-4 text-left hover:bg-brass/25"
                  >
                    <div className="font-serif text-lg font-bold text-parchment">
                      💬 {locale === "kz" ? npc.name_kz : npc.name_ru}
                    </div>
                    <div className="text-xs text-brass-light">
                      {locale === "kz" ? npc.role_kz : npc.role_ru}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Правая панель: Квест рассказчика (5 шагов) + Активный диалог / Артефакт */}
        <div className="lg:col-span-4 space-y-5">
          <div className="museum-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brass">
                <Sparkles className="h-4 w-4" />
                {locale === "kz"
                  ? `Сюжеттік мини-квест (${completedCount}/5)`
                  : `Мини-квест исследователя (${completedCount}/5)`}
              </span>
              {!isVisitor && <span className="font-mono text-xs text-emerald-300">+100 XP</span>}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-parchment-muted">
              {locale === "kz"
                ? "Мақсат: Киіз үй тұрмысын зерттеп, кейіпкерлермен сұхбаттасу арқылы рулық даудың себебін және жас Абайдың рухани таңдауын анықтаңыз."
                : "Цель рассказчика: Изучите этнографию юрты и поговорите с героями, чтобы раскрыть причину родового спора и выбор Абая."}
            </p>

            <div className="mt-3 space-y-2">
              {questSteps.map((st) => (
                <div
                  key={st.id}
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                    st.done
                      ? "border-emerald-400/50 bg-emerald-steppe/35 text-parchment"
                      : "border-brass/15 bg-obsidian/70 text-parchment-muted"
                  }`}
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      st.done ? "text-emerald-300" : "text-parchment-dim"
                    }`}
                  />
                  <span>{locale === "kz" ? st.kz : st.ru}</span>
                </div>
              ))}
            </div>

            {questRewarded && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-brass p-3 text-xs font-bold text-obsidian">
                <Award className="h-5 w-5 shrink-0" />
                <span>
                  {locale === "kz"
                    ? (isVisitor ? "Квест орындалды!" : "Квест орындалды! +100 XP және «Жидебай саяхатшысы» бейджі берілді!")
                    : (isVisitor ? "Квест завершён!" : "Квест завершён! Начислено +100 XP и бейдж «Исследователь Жидебая»!")}
                </span>
              </div>
            )}
          </div>

          {/* Карточка выбранного этнографического хотспота */}
          {activeHotspot && (
            <div className="museum-card rounded-2xl border-2 border-brass p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <FactAuthenticityBadge
                  type={activeHotspot.fact_type}
                  locale={locale}
                />
                <button
                  type="button"
                  onClick={() => setActiveHotspot(null)}
                  className="text-parchment-muted hover:text-parchment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <h3 className="font-serif text-2xl font-bold text-parchment">
                {locale === "kz"
                  ? activeHotspot.title_kz
                  : activeHotspot.title_ru}
              </h3>
              <p className="text-sm leading-relaxed text-parchment-muted">
                {locale === "kz"
                  ? activeHotspot.ethnography_kz
                  : activeHotspot.ethnography_ru}
              </p>
              <blockquote className="rounded-xl border-l-2 border-brass bg-obsidian/90 p-3 text-xs italic text-brass-light">
                {locale === "kz" ? activeHotspot.quote_kz : activeHotspot.quote_ru}
              </blockquote>
            </div>
          )}

          {/* Ветвящийся диалог с персонажем (NPC) */}
          {activeNpc && currentNpcNode && (
            <div className="museum-card rounded-2xl border-2 border-brass p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <FactAuthenticityBadge
                  type={currentNpcNode.fact_type}
                  locale={locale}
                />
                <button
                  type="button"
                  onClick={() => setActiveNpc(null)}
                  className="text-parchment-muted hover:text-parchment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-2xl font-bold text-brass">
                    {locale === "kz"
                      ? currentNpcNode.speaker_kz
                      : currentNpcNode.speaker_ru}
                  </h3>
                  <div className="text-xs text-parchment-dim">
                    {locale === "kz" ? activeNpc.role_kz : activeNpc.role_ru}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      locale === "kz"
                        ? currentNpcNode.text_kz
                        : currentNpcNode.text_ru
                    )
                  }
                  className="rounded-lg border border-brass/40 p-2 text-brass hover:bg-brass/15"
                  title="Озвучить реплику"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>

              <p className="rounded-xl bg-obsidian/90 p-3.5 text-sm leading-relaxed text-parchment">
                «{locale === "kz" ? currentNpcNode.text_kz : currentNpcNode.text_ru}»
              </p>

              {currentNpcNode.quoteSource_kz && (
                <div className="text-[11px] text-brass/85">
                  Дереккөз:{" "}
                  {locale === "kz"
                    ? currentNpcNode.quoteSource_kz
                    : currentNpcNode.quoteSource_ru}
                </div>
              )}

              <div className="space-y-2 pt-1">
                {currentNpcNode.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (ch.nextNodeId) {
                        setActiveNodeId(ch.nextNodeId);
                        const nextNode = activeNpc.nodes.find(
                          (n) => n.id === ch.nextNodeId
                        );
                        if (nextNode) {
                          speakText(
                            locale === "kz"
                              ? nextNode.text_kz
                              : nextNode.text_ru
                          );
                        }
                      } else {
                        setActiveNpc(null);
                      }
                    }}
                    className="w-full flex items-center gap-2 rounded-xl border border-brass/45 bg-brass/15 px-3.5 py-2.5 text-left text-xs font-semibold text-parchment hover:bg-brass hover:text-obsidian transition-colors"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span>{locale === "kz" ? ch.label_kz : ch.label_ru}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
