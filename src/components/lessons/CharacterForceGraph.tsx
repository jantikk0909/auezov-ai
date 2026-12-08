"use client";

import React, { useMemo, useState } from "react";
import { CharacterEntity, Locale } from "@/types/platform";
import { Quote, Users } from "lucide-react";

interface CharacterForceGraphProps {
  characters: CharacterEntity[];
  locale: Locale;
}

const RELATION_STYLES: Record<
  "kinship" | "friendship" | "conflict" | "mentorship",
  { stroke: string; dash?: string; label_kz: string; label_ru: string }
> = {
  kinship: {
    stroke: "#D1B078",
    label_kz: "Туыстық",
    label_ru: "Родство"
  },
  mentorship: {
    stroke: "#4DB6AC",
    label_kz: "Тәлімгерлік",
    label_ru: "Наставничество"
  },
  friendship: {
    stroke: "#81C784",
    label_kz: "Достық / Махаббат",
    label_ru: "Дружба / Любовь"
  },
  conflict: {
    stroke: "#E57373",
    dash: "6 4",
    label_kz: "Тартыс / Қақтығыс",
    label_ru: "Конфликт"
  }
};

export function CharacterForceGraph({
  characters,
  locale
}: CharacterForceGraphProps) {
  const [selectedId, setSelectedId] = useState<string>(
    characters[0]?.id || ""
  );

  // Круговая радиальная раскладка с главным героем в центре
  const layoutNodes = useMemo(() => {
    if (!characters.length) return [];
    const cx = 310;
    const cy = 210;
    const radius = 148;
    return characters.map((ch, idx) => {
      if (idx === 0) {
        return { ...ch, x: cx, y: cy, isCenter: true };
      }
      const angle = ((idx - 1) / (characters.length - 1)) * Math.PI * 2 - Math.PI / 2;
      return {
        ...ch,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        isCenter: false
      };
    });
  }, [characters]);

  const edges = useMemo(() => {
    const map = new Map(layoutNodes.map((n) => [n.id, n]));
    const list: {
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      type: "kinship" | "friendship" | "conflict" | "mentorship";
      label: string;
    }[] = [];

    const seen = new Set<string>();
    for (const src of layoutNodes) {
      for (const rel of src.relations) {
        const dst = map.get(rel.targetId);
        if (!dst) continue;
        const pairKey = [src.id, dst.id].sort().join("::");
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        list.push({
          key: pairKey,
          x1: src.x,
          y1: src.y,
          x2: dst.x,
          y2: dst.y,
          type: rel.type,
          label: locale === "kz" ? rel.label_kz : rel.label_ru
        });
      }
    }
    return list;
  }, [layoutNodes, locale]);

  const activeChar =
    characters.find((c) => c.id === selectedId) || characters[0];

  if (!activeChar) return null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Визуальная схема связей персонажей */}
      <div className="lg:col-span-7 museum-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-brass">
            <Users className="h-4 w-4" />
            {locale === "kz"
              ? "Түйінді басып кейіпкер досьесін ашыңыз"
              : "Нажмите на узел героя для просмотра досье и цитат"}
          </span>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(RELATION_STYLES) as Array<keyof typeof RELATION_STYLES>).map(
              (k) => (
                <span key={k} className="inline-flex items-center gap-1 text-[11px] text-parchment-muted">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: RELATION_STYLES[k].stroke }}
                  />
                  {locale === "kz"
                    ? RELATION_STYLES[k].label_kz
                    : RELATION_STYLES[k].label_ru}
                </span>
              )
            )}
          </div>
        </div>

        <svg
          viewBox="0 0 620 420"
          className="w-full h-auto rounded-xl bg-obsidian/90 border border-brass/15"
        >
          {/* Рёбра связей */}
          {edges.map((ed) => {
            const st = RELATION_STYLES[ed.type];
            return (
              <g key={ed.key}>
                <line
                  x1={ed.x1}
                  y1={ed.y1}
                  x2={ed.x2}
                  y2={ed.y2}
                  stroke={st.stroke}
                  strokeWidth="2.2"
                  strokeDasharray={st.dash}
                  strokeOpacity="0.8"
                />
              </g>
            );
          })}

          {/* Узлы персонажей */}
          {layoutNodes.map((node) => {
            const isSelected = node.id === activeChar.id;
            const shortName = (locale === "kz" ? node.name_kz : node.name_ru).split(" ")[0];
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle
                    r={node.isCenter ? 40 : 33}
                    fill="none"
                    stroke="#D1B078"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                )}
                <circle
                  r={node.isCenter ? 32 : 26}
                  fill={isSelected ? "#D1B078" : "#23261D"}
                  stroke="#D1B078"
                  strokeWidth={isSelected ? "3" : "1.8"}
                />
                <text
                  textAnchor="middle"
                  dy="5"
                  fontSize="14"
                  fontWeight="700"
                  fill={isSelected ? "#141510" : "#F5EFE3"}
                >
                  {shortName.slice(0, 2).toUpperCase()}
                </text>
                <rect
                  x="-64"
                  y={node.isCenter ? 37 : 31}
                  width="128"
                  height="20"
                  rx="6"
                  fill="#141510"
                  fillOpacity="0.88"
                />
                <text
                  textAnchor="middle"
                  y={node.isCenter ? 51 : 45}
                  fontSize="11.5"
                  fontWeight="600"
                  fill="#F5EFE3"
                >
                  {shortName}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Боковое досье выбранного персонажа */}
      <div className="lg:col-span-5 museum-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <span className="inline-block rounded-full bg-brass/20 border border-brass/40 px-3 py-1 text-xs font-semibold text-brass-light">
            {locale === "kz" ? activeChar.archetype_kz : activeChar.archetype_ru}
          </span>
          <h3 className="mt-3 font-serif text-2xl sm:text-3xl font-bold text-parchment">
            {locale === "kz" ? activeChar.name_kz : activeChar.name_ru}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-parchment-muted">
            {locale === "kz" ? activeChar.bio_kz : activeChar.bio_ru}
          </p>

          {/* Учебные формулировки по эпизодам */}
          {activeChar.quotes.length > 0 && (
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brass">
                <Quote className="h-3.5 w-3.5" />
                <span>
                  {locale === "kz" ? "Эпизодтың оқу мазмұндамасы" : "Учебный пересказ эпизода"}
                </span>
              </div>
              {activeChar.quotes.map((q, i) => (
                <div
                  key={i}
                  className="rounded-xl border-l-2 border-brass bg-obsidian/80 p-3 text-xs sm:text-sm italic text-parchment"
                >
                  {(locale === "kz" ? q.kz : q.ru).replace(/^«|»$/g, "")}
                  <div className="mt-1 not-italic text-[11px] text-brass/85">
                    — {q.chapter}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Список связей */}
        <div className="mt-5 border-t border-brass/20 pt-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-parchment-dim mb-2">
            {locale === "kz" ? "Қарым-қатынас желісі" : "Линии взаимоотношений"}
          </div>
          <div className="space-y-1.5">
            {activeChar.relations.map((r, i) => {
              const target = characters.find((c) => c.id === r.targetId);
              if (!target) return null;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedId(target.id)}
                  className="w-full flex items-center justify-between rounded-lg bg-obsidian px-3 py-2 text-xs hover:bg-white/5 transition-colors text-left"
                >
                  <span className="font-semibold text-parchment">
                    {locale === "kz" ? target.name_kz : target.name_ru}
                  </span>
                  <span className="text-brass-light">
                    {locale === "kz" ? r.label_kz : r.label_ru}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
