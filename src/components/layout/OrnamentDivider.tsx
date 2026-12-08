"use client";

import React, { useEffect, useRef, useState } from "react";

interface OrnamentDividerProps {
  variant?: "koshkar" | "tuyetaban";
  label?: string;
  className?: string;
}

/**
 * Қазақтың дәстүрлі ою-өрнегі («қошқар мүйіз» және «түйе табан»)
 * скролл кезінде контуры stroke-dashoffset арқылы сызылады (ТЗ 3.3-т.)
 */
export function OrnamentDivider({
  variant = "koshkar",
  label,
  className = ""
}: OrnamentDividerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`flex flex-col items-center justify-center py-6 select-none ${className}`}
    >
      {label && (
        <span className="mb-2 text-[11px] uppercase tracking-[0.28em] text-brass/80 font-medium">
          {label}
        </span>
      )}
      <svg
        viewBox="0 0 560 54"
        className="w-full max-w-xl h-11 overflow-visible"
        aria-hidden="true"
      >
        {/* Боковые латунные нити */}
        <line
          x1="16"
          y1="27"
          x2="188"
          y2="27"
          stroke="#D1B078"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <line
          x1="372"
          y1="27"
          x2="544"
          y2="27"
          stroke="#D1B078"
          strokeOpacity="0.35"
          strokeWidth="1"
        />

        {variant === "koshkar" ? (
          /* Қошқар мүйіз — рога архара */
          <path
            d="M196 27 C212 8, 240 8, 250 24 C256 34, 242 42, 234 33 C228 26, 236 18, 244 22 M250 24 L280 6 L310 24 M364 27 C348 8, 320 8, 310 24 C304 34, 318 42, 326 33 C332 26, 324 18, 316 22 M250 30 L280 48 L310 30"
            fill="none"
            stroke="#D1B078"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 480,
              strokeDashoffset: visible ? 0 : 480,
              transition: "stroke-dashoffset 1.6s cubic-bezier(0.22, 1, 0.36, 1)"
            }}
          />
        ) : (
          /* Түйе табан — верблюжий след */
          <path
            d="M210 27 Q235 8 258 27 Q235 46 210 27 Z M262 27 L280 9 L298 27 L280 45 Z M302 27 Q325 8 350 27 Q325 46 302 27 Z"
            fill="none"
            stroke="#D1B078"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 480,
              strokeDashoffset: visible ? 0 : 480,
              transition: "stroke-dashoffset 1.6s cubic-bezier(0.22, 1, 0.36, 1)"
            }}
          />
        )}

        <circle cx="280" cy="27" r="3.2" fill="#D1B078" />
      </svg>
    </div>
  );
}

export function FactAuthenticityBadge({
  type,
  locale
}: {
  type: "historical" | "literary_reconstruction";
  locale: "kz" | "ru";
}) {
  if (type === "historical") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-steppe/90 border border-emerald-light/60 px-3 py-1 text-xs font-medium text-parchment shadow-sm">
        <span className="h-2 w-2 rounded-full bg-emerald-300" />
        {locale === "kz" ? "Деректі тарихи факт" : "Документальный исторический факт"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brass/20 border border-brass/65 px-3 py-1 text-xs font-medium text-brass-light shadow-sm">
      <span className="h-2 w-2 rounded-full bg-brass" />
      {locale === "kz" ? "Авторлық көркем реконструкция" : "Художественная реконструкция автора"}
    </span>
  );
}
