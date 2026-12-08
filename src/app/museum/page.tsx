"use client";

import { fetchPublicContent, publicPath } from "@/lib/browser/visitor";
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Layers,
  Maximize2,
  Pause,
  Play,
  Volume2,
  X,
  ZoomIn
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { ExhibitEntity, MuseumRoomEntity } from "@/types/platform";
import { FactAuthenticityBadge } from "@/components/layout/OrnamentDivider";
import { useWebGlAvailable } from "@/lib/browser/useWebGlAvailable";
import { useMuseumNarration } from "@/lib/museum/useMuseumNarration";

const manuscriptSource = "https://litart.kz/wp-content/uploads/auez20/tom1.pdf#page=163";
const portraitSource = "https://abainst.kz/wp-content/uploads/Мұхтар-Әуезов.pdf#page=26";

const MuseumScene3D = dynamic(
  () => import("@/components/three/MuseumScene3D"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-2xl bg-obsidian-light text-sm text-brass">
        3D зал жүктелуде…
      </div>
    )
  }
);

function MuseumInner() {
  const searchParams = useSearchParams();
  const activeRoomSlug = searchParams.get("room") || "abai-zholy-hall";

  const { locale, liteMode } = useApp();
  const webGlAvailable = useWebGlAvailable(!liteMode);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [rooms, setRooms] = useState<MuseumRoomEntity[]>([]);
  const [exhibits, setExhibits] = useState<ExhibitEntity[]>([]);
  const [force2D, setForce2D] = useState<boolean>(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedExhibit, setSelectedExhibit] = useState<ExhibitEntity | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  // Аудиогид и режим автоматической экскурсии
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [tourIdx, setTourIdx] = useState<number>(0);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const nextTourStop = useRef<number | undefined>(undefined);
  const { audioRef, guideSpeaking, narrate, stop: stopNarration, subtitleText } = useMuseumNarration(locale);

  // Позиция игрока на мини-карте и мобильный джойстик
  const [playerPose, setPlayerPose] = useState({ position: [0, 5.65] as [number, number], yaw: 0 });
  const [joystick, setJoystick] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    fetchPublicContent("/api/museum")
      .then((r) => r.json())
      .then((d) => {
        setRooms(d.rooms || []);
        setExhibits(d.exhibits || []);
      })
      .catch(() => {});
  }, []);

  const activeRoom =
    rooms.find((r) => r.slug === activeRoomSlug) || rooms[0] || null;
  const activeRoomIndex = activeRoom ? rooms.indexOf(activeRoom) : -1;
  const previousRoom = activeRoomIndex > 0 ? rooms[activeRoomIndex - 1] : undefined;
  const nextRoom = activeRoomIndex >= 0 ? rooms[activeRoomIndex + 1] : undefined;
  const roomTitle = (room: MuseumRoomEntity) => locale === "kz" ? room.title_kz : room.title_ru;
  const roomExhibits = useMemo(() => exhibits.filter((ex) => ex.room_id === activeRoom?.id), [exhibits, activeRoom?.id]);

  const is3DRendered = Boolean(activeRoom?.has_full_3d && webGlAvailable && !force2D);
  const showingManuscript = selectedExhibit?.id === "ex-abai-manuscript-1942";

  const onPlayerMove = useCallback((position: [number, number], yaw: number) => setPlayerPose({ position, yaw }), []);
  const onUnavailable = useCallback(() => setForce2D(true), []);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, []);

  const stopGuide = useCallback(() => {
    window.clearTimeout(nextTourStop.current);
    setAutoTour(false);
    stopNarration();
  }, [stopNarration]);

  const closeExhibit = useCallback(() => {
    stopGuide();
    setSelectedExhibit(null);
  }, [stopGuide]);

  useEffect(() => {
    if (!selectedExhibit) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeExhibit();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [selectedExhibit, closeExhibit]);

  useEffect(() => {
    closeExhibit();
    setJoystick({ x: 0, y: 0 });
  }, [activeRoomSlug, locale, closeExhibit]);

  useEffect(() => () => {
    window.clearTimeout(nextTourStop.current);
  }, []);

  const startTour = () => {
    if (roomExhibits.length === 0) return;
    setAutoTour(true);

    const visit = (index: number) => {
      setTourIdx(index);
      narrate(roomExhibits[index], () => {
        if (roomExhibits.length === 1) {
          setAutoTour(false);
          return;
        }
        const nextIndex = (index + 1) % roomExhibits.length;
        nextTourStop.current = window.setTimeout(() => visit(nextIndex), 800);
      });
    };

    visit(0);
  };

  const selectRoom = (slug: string) => {
    if (activeRoom?.slug === slug) return;
    const query = new URLSearchParams(searchParams.toString());
    query.set("room", slug);
    window.history.pushState(null, "", `${window.location.pathname}?${query}`);
  };

  const inspectExhibit = (exhibit: ExhibitEntity) => {
    stopGuide();
    setSavedToast(false);
    setZoomPercent(100);
    setSelectedExhibit(exhibit);
    narrate(exhibit);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const bookmarkExhibit = async (ex: ExhibitEntity) => {
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "exhibit",
        title: locale === "kz" ? ex.title_kz : ex.title_ru,
        text: ex.year_label,
        url: `/museum?room=${activeRoom?.slug || "abai-zholy-hall"}`
      })
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const autoTourTarget =
    autoTour && roomExhibits[tourIdx % roomExhibits.length]
      ? roomExhibits[tourIdx % roomExhibits.length].coords_3d
      : null;

  const renderExhibitDialog = (dialog: React.ReactNode) => fullscreen && containerRef.current
    ? createPortal(dialog, containerRef.current)
    : dialog;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <audio ref={audioRef} preload="none" />
      {/* Шапка музея и телепорт по 5 залам */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.26em] text-brass">
            {locale === "kz" ? "Виртуалды музей" : "Виртуальный музей"}
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-5xl font-bold text-parchment">
            {locale === "kz"
              ? "Мұхтар Әуезовтің цифрлық мұражайы"
              : "Виртуальный 3D-музей Мухтара Ауэзова"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!roomExhibits.length}
            onClick={autoTour ? stopGuide : startTour}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              autoTour
                ? "bg-emerald-steppe text-parchment border border-emerald-300"
                : "bg-brass text-obsidian shadow-brassGlow"
            }`}
          >
            {autoTour ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>
              {autoTour
                ? locale === "kz"
                  ? "Автоэкскурсияны тоқтату"
                  : "Остановить экскурсию"
                : locale === "kz"
                ? "Автоматты экскурсия + Аудиогид"
                : "Автоэкскурсия с аудиогидом"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setForce2D((v) => !v)}
            disabled={!activeRoom?.has_full_3d || !webGlAvailable}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass/45 bg-obsidian-light px-3.5 py-2.5 text-xs font-semibold text-parchment hover:border-brass disabled:opacity-50"
          >
            <Layers className="h-4 w-4 text-brass" />
            <span>
              {is3DRendered
                ? locale === "kz"
                  ? "2D-галереяға ауысу"
                  : "Переключить в 2D-галерею"
                : webGlAvailable ? "3D" : locale === "kz" ? "2D галерея" : "2D-галерея"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass/35 bg-obsidian-light px-3 py-2.5 text-xs text-brass hover:bg-brass/15"
            title="Fullscreen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Быстрый телепорт между 5 залами экспозиции */}
      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {rooms.map((rm) => {
          const active = rm.slug === activeRoom?.slug;
          const has3D = rm.has_full_3d && webGlAvailable && !force2D;
          return (
            <button
              key={rm.id}
              type="button"
              onClick={() => selectRoom(rm.slug)}
              aria-pressed={active}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                active
                  ? "border-brass bg-brass/20 text-parchment shadow-brassGlow"
                  : "border-brass/20 bg-obsidian-light/85 text-parchment-muted hover:border-brass/55"
              }`}
            >
              <div className="flex w-full items-center justify-between text-[11px]">
                <span className="font-mono text-brass">ЗАЛ #{rm.order_index}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    has3D
                      ? "bg-brass text-obsidian"
                      : "bg-obsidian text-parchment-dim border border-brass/25"
                  }`}
                >
                  {has3D ? "3D" : "2D"}
                </span>
              </div>
              <div className="mt-1 font-serif text-base font-bold text-parchment">
                {locale === "kz" ? rm.title_kz : rm.title_ru}
              </div>
            </button>
          );
        })}
      </div>

      {/* Главное окно экспозиции: 3D сцена ИЛИ интерактивная 2D-галерея */}
      <div
        ref={containerRef}
        className="relative mt-5 rounded-3xl border border-brass/35 bg-obsidian overflow-hidden"
      >
        {!activeRoom ? (
          <p role="status" className="p-10 text-center text-parchment-muted">{locale === "kz" ? "Музей залдары жүктелуде…" : "Залы музея загружаются…"}</p>
        ) : is3DRendered ? (
          <div className="museum-viewport relative h-[400px] w-full bg-[#151d25] sm:h-[580px]">
            <MuseumScene3D
              roomSlug={activeRoom.slug}
              roomTitle={roomTitle(activeRoom)}
              exhibits={roomExhibits}
              locale={locale}
              previousRoom={previousRoom && { slug: previousRoom.slug, title: roomTitle(previousRoom) }}
              nextRoom={nextRoom && { slug: nextRoom.slug, title: roomTitle(nextRoom) }}
              selectedExhibitId={selectedExhibit?.id || null}
              onSelectRoom={selectRoom}
              onSelectExhibit={inspectExhibit}
              autoTourTarget={autoTourTarget}
              joystickVector={joystick}
              onPlayerMove={onPlayerMove}
              onUnavailable={onUnavailable}
            />

            <div className="pointer-events-none absolute left-3 top-3 max-w-[80%] rounded-xl border border-brass/35 bg-obsidian/85 px-3 py-2 text-sm text-parchment sm:max-w-[60%]">
              <h2 className="font-semibold text-brass-light">{roomTitle(activeRoom)}</h2>
              <p className="mt-0.5 text-xs text-parchment-muted">
                {locale === "kz"
                  ? "Көріністі бұру үшін сүйреңіз. Есік пен жәдігерді басып ашыңыз."
                  : "Перетащите сцену, чтобы оглядеться. Нажмите на дверь или витрину, чтобы открыть её."}
                <span className="hidden sm:inline">{locale === "kz" ? " WASD және бағыттауыштармен жүріңіз." : " Для движения используйте WASD или стрелки."}</span>
              </p>
            </div>

            <div className="absolute right-4 top-4 hidden w-36 rounded-xl border border-brass/40 bg-obsidian/85 p-2 lg:block">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-brass-light">
                <Compass size={14} aria-hidden="true" />{locale === "kz" ? "Зал картасы" : "План зала"}
              </p>
              <div className="relative h-24 rounded-md border border-brass/25 bg-obsidian-light">
                {roomExhibits.map((ex) => (
                  <button key={ex.id} type="button" aria-label={locale === "kz" ? ex.title_kz : ex.title_ru}
                    onClick={() => inspectExhibit(ex)}
                    style={{ left: ((ex.coords_3d[0] + 7.5) / 15) * 100 + "%", top: ((ex.coords_3d[2] + 7.5) / 15) * 100 + "%" }}
                    className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brass hover:ring-2 hover:ring-brass-light" />
                ))}
                <div aria-hidden="true" className="pointer-events-none absolute text-sm leading-none text-emerald-300"
                  style={{
                    left: ((playerPose.position[0] + 7.5) / 15) * 100 + "%",
                    top: ((playerPose.position[1] + 7.5) / 15) * 100 + "%",
                    transform: "translate(-50%, -50%) rotate(" + -playerPose.yaw + "rad)"
                  }}>▲</div>
              </div>
            </div>

            <div className="museum-move-controls absolute bottom-3 left-3 flex touch-none gap-1" role="group"
              aria-label={locale === "kz" ? "Залда қозғалу" : "Движение по залу"}>
              {[
                { symbol: "‹", x: -1, y: 0, kz: "Солға", ru: "Влево" },
                { symbol: "↑", x: 0, y: 1, kz: "Алға", ru: "Вперёд" },
                { symbol: "↓", x: 0, y: -1, kz: "Артқа", ru: "Назад" },
                { symbol: "›", x: 1, y: 0, kz: "Оңға", ru: "Вправо" }
              ].map(({ symbol, x, y, kz, ru }) => (
                <button key={symbol} type="button" aria-label={locale === "kz" ? kz : ru}
                  className="grid size-11 place-items-center rounded-lg border border-brass/45 bg-obsidian/90 text-xl font-semibold text-brass-light active:bg-brass active:text-obsidian"
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setJoystick({ x, y });
                  }}
                  onLostPointerCapture={() => setJoystick({ x: 0, y: 0 })}
                  onKeyDown={(event) => {
                    if (event.key === " " || event.key === "Enter") setJoystick({ x, y });
                  }}
                  onKeyUp={() => setJoystick({ x: 0, y: 0 })}
                  onBlur={() => setJoystick({ x: 0, y: 0 })}>
                  {symbol}
                </button>
              ))}
            </div>

            <nav className="absolute bottom-3 right-3 flex gap-1.5" aria-label={locale === "kz" ? "Көрші залдар" : "Соседние залы"}>
              {previousRoom && (
                <button type="button" onClick={() => selectRoom(previousRoom.slug)}
                  title={roomTitle(previousRoom)} aria-label={(locale === "kz" ? "Алдыңғы зал. " : "Предыдущий зал. ") + roomTitle(previousRoom)}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-brass/50 bg-obsidian/90 px-2.5 text-sm font-semibold text-brass-light hover:bg-brass/20">
                  <ChevronLeft size={17} /><span className="hidden md:inline">{locale === "kz" ? "Алдыңғы зал" : "Предыдущий зал"}</span>
                </button>
              )}
              {nextRoom && (
                <button type="button" onClick={() => selectRoom(nextRoom.slug)}
                  title={roomTitle(nextRoom)} aria-label={(locale === "kz" ? "Келесі зал. " : "Следующий зал. ") + roomTitle(nextRoom)}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg bg-brass px-2.5 text-sm font-semibold text-obsidian hover:bg-brass-light">
                  <span className="hidden md:inline">{locale === "kz" ? "Келесі зал" : "Следующий зал"}</span><ChevronRight size={17} />
                </button>
              )}
            </nav>
            {fullscreen && (
              <button type="button" onClick={toggleFullscreen} aria-label={locale === "kz" ? "Толық экраннан шығу" : "Выйти из полноэкранного режима"}
                className="absolute bottom-16 right-3 grid size-11 place-items-center rounded-lg border border-brass/50 bg-obsidian/90 text-brass-light">
                <X size={19} />
              </button>
            )}
          </div>
        ) : (
          <div className="p-6 sm:p-8 space-y-6 bg-gradient-to-b from-obsidian-light to-obsidian">
            <div className="border-b border-brass/20 pb-4">
              <div className="text-xs font-mono uppercase text-brass">
                {locale === "kz"
                  ? "ИНТЕРАКТИВТІ 2D МҰРАЖАЙ ГАЛЕРЕЯСЫ (LITE / WEBGL-FREE РЕЖИМІ)"
                  : "ИНТЕРАКТИВНАЯ 2D-ГАЛЕРЕЯ ЗАЛА (ОПТИМИЗИРОВАНО ДЛЯ ВСЕХ УСТРОЙСТВ)"}
              </div>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-parchment">
                {activeRoom
                  ? locale === "kz"
                    ? activeRoom.title_kz
                    : activeRoom.title_ru
                  : ""}
              </h2>
              <p className="mt-1 text-sm text-parchment-muted">
                {activeRoom
                  ? locale === "kz"
                    ? activeRoom.subtitle_kz
                    : activeRoom.subtitle_ru
                  : ""}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {roomExhibits.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => inspectExhibit(ex)}
                  className="museum-card museum-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-mono text-brass">{ex.year_label}</span>
                      <FactAuthenticityBadge type={ex.fact_type} locale={locale} />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-parchment">
                      {locale === "kz" ? ex.title_kz : ex.title_ru}
                    </h3>
                    <p className="mt-2 text-sm text-parchment-muted line-clamp-3">
                      {locale === "kz" ? ex.description_kz : ex.description_ru}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-brass">
                    <Expand className="h-3.5 w-3.5" />
                    <span>
                      {locale === "kz"
                        ? "Жоғары сапада ашу + Аудиогид"
                        : "Открыть витрину (Zoom + Расшифровка)"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Текст текущей записи аудиогида */}
        {subtitleText && (
          <div className="border-t border-brass/30 bg-obsidian/95 px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Volume2
                className={`h-5 w-5 text-brass shrink-0 ${
                  guideSpeaking ? "animate-pulse" : ""
                }`}
              />
              <p className="text-xs sm:text-sm text-parchment leading-relaxed">
                <span className="font-semibold text-brass mr-1.5">
                  [{locale === "kz" ? "Аудиогид субтитрі" : "Субтитры аудиогида"}]:
                </span>
                {subtitleText}
              </p>
            </div>
            <button
              type="button"
              onClick={stopGuide}
              aria-label={locale === "kz" ? "Аудиогидті тоқтату" : "Остановить аудиогид"}
              className="shrink-0 rounded-lg border border-brass/35 px-2.5 py-1 text-xs text-parchment-muted hover:text-parchment"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Быстрая лента экспонатов текущего зала под сценой */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {roomExhibits.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => inspectExhibit(ex)}
            className="museum-card rounded-xl p-4 text-left hover:border-brass transition-colors"
          >
            <div className="text-[11px] font-mono text-brass">{ex.year_label}</div>
            <div className="mt-1 font-serif text-lg font-bold text-parchment">
              {locale === "kz" ? ex.title_kz : ex.title_ru}
            </div>
          </button>
        ))}
      </div>

      <section className="museum-card mt-6 rounded-2xl p-5 sm:p-6" aria-labelledby="museum-archive-title">
        <h2 id="museum-archive-title" className="font-serif text-2xl font-bold text-parchment">{locale === "kz" ? "Мұрағат материалдары" : "Архивные материалы"}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <a href={manuscriptSource} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-xl border border-brass/35 p-3 hover:bg-brass/10">
            <img src={publicPath("/images/abai-manuscript.webp")} width="76" height="104" className="h-24 w-[76px] rounded object-cover" alt="" />
            <div>
              <div className="font-semibold text-parchment">{locale === "kz" ? "«Абай жолы». Араб қарпіндегі қолжазба" : "«Путь Абая». Рукопись арабской графикой"}</div>
              <p className="mt-1 text-sm text-brass-light">{locale === "kz" ? "Әдебиет және өнер институты · 1-том" : "Институт литературы и искусства · том 1"}</p>
            </div>
          </a>
          <a href={portraitSource} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-xl border border-brass/35 p-3 hover:bg-brass/10">
            <img src={publicPath("/images/auezov-archive.webp")} width="76" height="104" className="h-24 w-[76px] rounded object-cover" alt="" />
            <div>
              <div className="font-semibold text-parchment">{locale === "kz" ? "Мұхтар Әуезовтің архивтік фотосы" : "Архивная фотография Мухтара Ауэзова"}</div>
              <p className="mt-1 text-sm text-brass-light">{locale === "kz" ? "ҚазҰУ Абай институты · электронды көрме" : "Институт Абая КазНУ · электронная выставка"}</p>
            </div>
          </a>
        </div>
      </section>

      {/* Модальное окно детального осмотра экспоната с высоким разрешением (Zoom) и расшифровкой рукописи */}
      {selectedExhibit && renderExhibitDialog(
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="museum-exhibit-title" className="museum-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-brass p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-xs font-mono text-brass">
                    {selectedExhibit.year_label}
                  </span>
                  <FactAuthenticityBadge
                    type={selectedExhibit.fact_type}
                    locale={locale}
                  />
                </div>
                <h2 id="museum-exhibit-title" className="font-serif text-2xl sm:text-3xl font-bold text-parchment">
                  {locale === "kz"
                    ? selectedExhibit.title_kz
                    : selectedExhibit.title_ru}
                </h2>
              </div>
              <button
                type="button"
                autoFocus
                aria-label={locale === "kz" ? "Жәдігерді жабу" : "Закрыть экспонат"}
                onClick={closeExhibit}
                className="rounded-lg border border-brass/35 p-2 text-parchment-muted hover:text-parchment"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Интерактивный архивный лист с масштабированием (Zoom 100% - 220%) */}
            <div className="mt-5 rounded-2xl border border-brass/35 bg-obsidian p-4 overflow-auto">
              <div className="mb-3 flex items-center justify-between text-xs text-brass">
                <span className="inline-flex items-center gap-1.5">
                  <ZoomIn className="h-4 w-4" />
                  {locale === "kz"
                    ? `Жоғары ажыратымдылықтағы қарау (${zoomPercent}%)`
                    : `Детальный архивный осмотр (${zoomPercent}%)`}
                </span>
                <input
                  type="range"
                  aria-label={locale === "kz" ? "Масштаб" : "Масштаб"}
                  min={100}
                  max={220}
                  step={15}
                  value={zoomPercent}
                  onChange={(e) => setZoomPercent(Number(e.target.value))}
                  className="w-32 accent-[#D1B078]"
                />
              </div>

              {showingManuscript ? (
                <figure className="max-h-96 overflow-auto rounded-lg bg-black/35">
                  <img src={publicPath("/images/abai-manuscript.webp")} alt={locale === "kz" ? "«Абай жолының» араб қарпімен жазылған қолжазба парағы" : "Лист рукописи «Пути Абая», написанный арабским письмом"}
                    className="mx-auto block max-w-none" style={{ width: `${zoomPercent}%`, minWidth: 240 }} />
                  <figcaption className="p-3 text-sm text-brass-light">
                    <a href={manuscriptSource} target="_blank" rel="noreferrer" className="underline">{locale === "kz" ? "Басылымдағы сканды ашу" : "Открыть скан в издании"}</a>
                  </figcaption>
                </figure>
              ) : <div
                style={{
                  transform: `scale(${zoomPercent / 100})`,
                  transformOrigin: "top left"
                }}
                className="rounded-xl border border-brass/40 bg-[#F5EFE3] p-5 text-[#141510] transition-transform"
              >
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#78543B]">
                  {locale === "kz" ? "Жәдігер сипаттамасы" : "Описание экспоната"} · {selectedExhibit.year_label}
                </div>
                <p className="mt-2 font-serif text-lg italic leading-relaxed">
                  {locale === "kz"
                    ? selectedExhibit.transcript_kz || selectedExhibit.description_kz
                    : selectedExhibit.transcript_ru || selectedExhibit.description_ru}
                </p>
              </div>}
            </div>

            <p className="mt-5 text-sm sm:text-base leading-relaxed text-parchment-muted">
              {locale === "kz"
                ? selectedExhibit.description_kz
                : selectedExhibit.description_ru}
            </p>

            {selectedExhibit.transcript_kz && (
              <div className="mt-4 rounded-2xl border-l-4 border-brass bg-terracotta/20 p-4 text-sm text-parchment">
                <div className="text-xs font-bold uppercase tracking-wider text-brass mb-1">
                  {locale === "kz"
                    ? "Қолжазбаның мәтіндік транскрипциясы:"
                    : "Текстовая расшифровка рукописи:"}
                </div>
                {locale === "kz"
                  ? selectedExhibit.transcript_kz
                  : selectedExhibit.transcript_ru}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-brass/20 pt-4">
              <button
                type="button"
                onClick={() => guideSpeaking ? stopGuide() : narrate(selectedExhibit)}
                className="inline-flex items-center gap-2 rounded-xl bg-brass px-4 py-2.5 text-xs sm:text-sm font-bold text-obsidian"
              >
                {guideSpeaking ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>
                  {guideSpeaking
                    ? locale === "kz" ? "Дыбысты тоқтату" : "Остановить озвучку"
                    : locale === "kz" ? "Аудиогидті тыңдау" : "Послушать аудиогид"}
                </span>
              </button>

              {process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" && <button
                type="button"
                onClick={() => bookmarkExhibit(selectedExhibit)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-brass/45 px-4 py-2.5 text-xs font-semibold text-brass-light hover:bg-brass/15"
              >
                <BookmarkPlus className="h-4 w-4" />
                <span>
                  {savedToast
                    ? locale === "kz"
                      ? "Сақталды!"
                      : "В избранном!"
                    : locale === "kz"
                    ? "Таңдаулыға қосу"
                    : "Сохранить экспонат"}
                </span>
              </button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MuseumPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
          Мұражай жүктелуде...
        </div>
      }
    >
      <MuseumInner />
    </Suspense>
  );
}

