"use client";

import { isVisitor, publicPath } from "@/lib/browser/visitor";
import React, { useCallback, useEffect, useState } from "react";
import { useShareOrigin } from "@/lib/qr/useShareOrigin";
import { audienceQr, juryQuizHref } from "@/lib/qr/defense";
import QRCode from "qrcode";
import { BarChart3, Download, ExternalLink, PlusCircle, QrCode } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { OrnamentDivider } from "@/components/layout/OrnamentDivider";

const PRESET_TARGETS = [
  {
    entity_type: audienceQr.entity_type,
    label_kz: audienceQr.label_kz,
    label_ru: audienceQr.label_ru,
    target_url: audienceQr.target_url
  },
  {
    entity_type: "quiz",
    label_kz: "Жюри мен сыныпқа арналған жедел QR-блиц тренажёр",
    label_ru: "Экспресс-тренажёр для жюри и класса (QR-блиц)",
    target_url: juryQuizHref
  },
  {
    entity_type: "museum",
    label_kz: "3D-Мұражай: «Абай жолы» залы және 1942 ж. қолжазба",
    label_ru: "3D-Музей: Зал «Путь Абая» и рукопись 1942 г.",
    target_url: "/museum?room=abai-zholy-hall"
  },
  {
    entity_type: "world",
    label_kz: "Шығарма әлеміне саяхат: ХІХ ғ. Жидебай ауылы",
    label_ru: "Путешествие в роман: Аул XIX века (Жидебай)",
    target_url: "/world"
  },
  {
    entity_type: "lesson",
    label_kz: "Мультимедиалық сабақ + Кейіпкерлер графы (11-сынып)",
    label_ru: "Мультимедийный урок + Граф персонажей (11 класс)",
    target_url: "/lessons"
  },
  {
    entity_type: "lesson",
    label_kz: "Бейнесабақ және аудио: «Қайтқанда»",
    label_ru: "Видеоурок и аудио «Возвращение»",
    target_url: "/lessons?stage=3"
  },
  {
    entity_type: "library",
    label_kz: "Кітапхана: «Көксерек» повесінің парақталмалы ридері (7-сынып)",
    label_ru: "Библиотека: Page-Flip ридер повести «Көксерек» (7 класс)",
    target_url: "/library/kokserek?page=1"
  }
];

interface QrRecord {
  id: string;
  code: string;
  label_kz: string;
  label_ru: string;
  entity_type: string;
  target_url: string;
  scans_count: number;
  unique_visitors: number;
  scan_events: { at: string; ua: string }[];
}

export default function QrSystemPage() {
  const { locale } = useApp();
  const { origin, localOnly } = useShareOrigin();
  const [qrList, setQrList] = useState<QrRecord[]>([]);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [activeQr, setActiveQr] = useState<QrRecord | null>(null);
  const [previewPng, setPreviewPng] = useState<string>("");
  const destination = activeQr && (isVisitor ? `${activeQr.target_url}/` : `/q/${activeQr.code}`);
  const trackUrl = origin && destination ? origin + publicPath(destination) : "";

  const loadQrList = useCallback(async () => {
    const list: QrRecord[] = isVisitor
      ? [{ ...audienceQr, scans_count: 0, unique_visitors: 0, scan_events: [] }]
      : (await (await fetch("/api/qr", { cache: "no-store" })).json()).qrCodes || [];
    setQrList(list);
    setActiveQr((current) => list.find((qr) => qr.id === current?.id) ?? list.find((qr) => qr.code === audienceQr.code) ?? list[0] ?? null);
  }, []);

  useEffect(() => {
    loadQrList();
  }, [loadQrList]);

  useEffect(() => {
    if (!trackUrl) return;
    let cancelled = false;
    setPreviewPng("");
    QRCode.toDataURL(trackUrl, {
      width: 340,
      margin: 4,
      color: { dark: "#141510", light: "#F5EFE3" }
    })
      .then((dataUrl) => { if (!cancelled) setPreviewPng(dataUrl); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [trackUrl]);

  // Генерация нового уникального QR в 2 клика
  const handleCreateQr = async () => {
    const preset = PRESET_TARGETS[selectedPresetIdx];
    const res = await fetch("/api/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preset)
    });
    const data = await res.json();
    if (data.qr) {
      setActiveQr(data.qr);
      await loadQrList();
    }
  };

  // Экспорт в векторный SVG с фирменной латунно-орнаментальной рамкой (для типографии и школьных стендов)
  const downloadBrandedSvg = async () => {
    if (!activeQr || !trackUrl) return;
    const rawSvg = await QRCode.toString(trackUrl, {
      type: "svg",
      margin: 4,
      color: { dark: "#141510", light: "#F5EFE3" }
    });

    const innerMatch = rawSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
    const viewBoxMatch = rawSvg.match(/viewBox="([^"]+)"/);
    const vb = viewBoxMatch ? viewBoxMatch[1] : "0 0 33 33";
    const inner = innerMatch ? innerMatch[1] : "";
    const title = (locale === "kz" ? activeQr.label_kz : activeQr.label_ru).slice(0, 44)
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

    const framedSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="520" height="620" viewBox="0 0 520 620">
  <rect width="520" height="620" rx="28" fill="#141510"/>
  <rect x="16" y="16" width="488" height="588" rx="20" fill="none" stroke="#D1B078" stroke-width="3"/>
  <text x="260" y="64" text-anchor="middle" font-family="Georgia, serif" font-size="24" font-weight="bold" fill="#D1B078">ӘУЕЗОВ ӘЛЕМІ • AUEZOV WORLD</text>
  <rect x="80" y="96" width="360" height="360" rx="18" fill="#F5EFE3" stroke="#D1B078" stroke-width="4"/>
  <svg x="100" y="116" width="320" height="320" viewBox="${vb}">${inner}</svg>
  <text x="260" y="505" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="600" fill="#F5EFE3">${title}</text>
  <text x="260" y="540" text-anchor="middle" font-family="monospace" font-size="14" fill="#D1B078">CODE: ${activeQr.code}</text>
  <path d="M180 572 Q220 555 260 572 Q300 555 340 572" fill="none" stroke="#D1B078" stroke-width="2"/>
</svg>`;

    const blob = new Blob([framedSvg], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `auezov-qr-${activeQr.code}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // Экспорт в растровый PNG с фирменной рамкой (для презентаций и рабочих листов)
  const downloadBrandedPng = async () => {
    if (!activeQr || !previewPng) return;
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 760;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#141510";
    ctx.fillRect(0, 0, 640, 760);
    ctx.strokeStyle = "#D1B078";
    ctx.lineWidth = 5;
    ctx.strokeRect(22, 22, 596, 716);

    ctx.fillStyle = "#D1B078";
    ctx.font = "bold 28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("ӘУЕЗОВ ӘЛЕМІ • AUEZOV WORLD", 320, 82);

    const img = new Image();
    img.src = previewPng;
    await img.decode();
    ctx.fillStyle = "#F5EFE3";
    ctx.fillRect(110, 118, 420, 420);
    ctx.drawImage(img, 130, 138, 380, 380);

    ctx.fillStyle = "#F5EFE3";
    ctx.font = "600 18px sans-serif";
    const title = (locale === "kz" ? activeQr.label_kz : activeQr.label_ru).slice(0, 46);
    ctx.fillText(title, 320, 592);

    ctx.fillStyle = "#D1B078";
    ctx.font = "16px monospace";
    ctx.fillText(`QR ID: ${activeQr.code}`, 320, 636);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `auezov-qr-${activeQr.code}.png`;
    a.click();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="text-center">
        <span className="text-xs uppercase tracking-[0.26em] text-brass">
          ҚАҒАЗ ОҚУЛЫҚ ПЕН ЦИФРЛЫҚ ОРТА КӨПІРІ • SVG / PNG ЭКСПОРТ
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-bold text-parchment">
          {locale === "kz"
            ? (isVisitor ? "Қорғау бағытының QR-коды" : "Фирмалық QR-кодтар генераторы және аналитикасы")
            : (isVisitor ? "QR-код маршрута защиты" : "Система брендированных QR-кодов и аналитики переходов")}
        </h1>
      </div>

      <OrnamentDivider variant="koshkar" />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Левая колонка: Генерация за 2 клика + реестр и аналитика */}
        <div className="lg:col-span-7 space-y-6">
          {process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" && <div className="museum-card rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-parchment">
              {locale === "kz"
                ? "1-қадам: Платформа объектісін таңдап, 2 кликпен QR жасаңыз"
                : "Генерация уникального QR-кода преподавателем за 2 клика"}
            </h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={selectedPresetIdx}
                onChange={(e) => setSelectedPresetIdx(Number(e.target.value))}
                className="flex-1 rounded-xl border border-brass/35 bg-obsidian px-4 py-3 text-sm text-parchment"
              >
                {PRESET_TARGETS.map((p, idx) => (
                  <option key={idx} value={idx}>
                    {locale === "kz" ? p.label_kz : p.label_ru}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCreateQr}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brass px-5 py-3 text-sm font-bold text-obsidian shadow-brassGlow hover:bg-brass-light"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{locale === "kz" ? "QR жасау" : "Создать QR"}</span>
              </button>
            </div>
          </div>}

          {/* Встроенная аналитика переходов по каждому QR-коду */}
          <div className="museum-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-brass">
              <BarChart3 className="h-5 w-5" />
              <h3 className="font-serif text-2xl font-bold text-parchment">
                {locale === "kz"
                  ? (isVisitor ? "Көрермендер бағыты" : "QR сканерлеу аналитикасы")
                  : (isVisitor ? "Маршрут для зрителей" : "Аналитика сканирований и уникальных переходов")}
              </h3>
            </div>

            <div className="space-y-3">
              {qrList.map((qr) => {
                const selected = activeQr?.id === qr.id;
                return (
                  <div
                    key={qr.id}
                    onClick={() => setActiveQr(qr)}
                    className={`cursor-pointer rounded-xl border p-4 transition-all ${
                      selected
                        ? "border-brass bg-brass/15"
                        : "border-brass/20 bg-obsidian/80 hover:border-brass/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-brass">
                          #{qr.code}
                        </span>
                        <div className="font-semibold text-parchment text-sm sm:text-base">
                          {locale === "kz" ? qr.label_kz : qr.label_ru}
                        </div>
                      </div>
                      {!isVisitor && <div className="flex items-center gap-4 text-right">
                        <div>
                          <div className="font-serif text-xl font-bold text-brass">
                            {qr.scans_count}
                          </div>
                          <div className="text-[10px] text-parchment-dim">
                            {locale === "kz" ? "Сканерлеу" : "Сканирований"}
                          </div>
                        </div>
                        <div>
                          <div className="font-serif text-xl font-bold text-emerald-300">
                            {qr.unique_visitors}
                          </div>
                          <div className="text-[10px] text-parchment-dim">
                            {locale === "kz" ? "Бірегей" : "Уникальных"}
                          </div>
                        </div>
                      </div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Правая колонка: Фирменный макет и экспорт SVG / PNG */}
        <div className="lg:col-span-5">
          {activeQr && (
            <div className="museum-card rounded-3xl border-2 border-brass/70 p-6 text-center space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brass/20 px-3 py-1 text-xs font-mono font-bold text-brass-light">
                <QrCode className="h-3.5 w-3.5" />
                <span>CODE: {activeQr.code}</span>
              </div>

              <h3 className="font-serif text-xl font-bold text-parchment">
                {locale === "kz" ? activeQr.label_kz : activeQr.label_ru}
              </h3>
              {localOnly && (
                <p className="text-sm text-brass-light">
                  {locale === "kz" ? "Телефоннан ашу үшін сайттың желілік мекенжайын пайдаланыңыз." : "Для сканирования телефоном откройте сайт по сетевому адресу."}
                </p>
              )}

              {previewPng && (
                <div className="mx-auto inline-block rounded-2xl border-4 border-brass bg-parchment p-3 shadow-brassGlow">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewPng}
                    alt={activeQr.code}
                    className="h-60 w-60 object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={downloadBrandedSvg}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brass py-3 text-xs sm:text-sm font-bold text-obsidian hover:bg-brass-light"
                >
                  <Download className="h-4 w-4" />
                  <span>SVG (Баспахана)</span>
                </button>
                <button
                  type="button"
                  onClick={downloadBrandedPng}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brass bg-obsidian-light py-3 text-xs sm:text-sm font-bold text-brass-light hover:bg-brass/15"
                >
                  <Download className="h-4 w-4" />
                  <span>PNG (Слайд)</span>
                </button>
              </div>

              <a
                href={publicPath(destination || "/jury/")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brass hover:underline pt-1"
              >
                <span>
                  {locale === "kz"
                    ? (isVisitor ? "Қорғау бағытын ашу" : "Трекер арқылы өтуді тексеру (/q/" + activeQr.code + ")")
                    : (isVisitor ? "Открыть маршрут для зрителей" : "Проверить переход со счётчиком (/q/" + activeQr.code + ")")}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
