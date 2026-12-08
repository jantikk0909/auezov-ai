"use client";

import { fetchPublicContent, publicPath } from "@/lib/browser/visitor";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BookOpen, Compass, MapPin, Pause, Play, Route, Video } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { homecomingRoute, homecomingStops } from "@/lib/map/homecoming";
import type { Locale, MapLocationEntity, MapRouteEntity } from "@/types/platform";

const AuezovMapCanvas = dynamic(() => import("@/components/map/AuezovMapCanvas"), {
  ssr: false,
  loading: () => <div className="h-[370px] rounded-2xl border border-brass/30 bg-obsidian-light sm:h-[480px]" />
});

const noPlaces: MapLocationEntity[] = [];

const museumMedia: Record<string, { image: string; credit: string; photoSource: string; license: string; video: string }> = {
  "loc-semei": { image: "semei", credit: "Ерден Карсыбеков · 2022", photoSource: "Alash_arystary_museum.jpg", license: "4.0", video: "bwmKOvTRR-8" },
  "loc-zhidebai": { image: "zhidebai", credit: "Yakov Fedorov · 2014", photoSource: "Abai_House_in_Zhidebay.JPG", license: "3.0", video: "m2lxq7XY6Wo" },
  "loc-borli": { image: "borili", credit: "Yakov Fedorov · 2014", photoSource: "Auezov_House_in_Borli.JPG", license: "3.0", video: "0KIMc7T1IJw" }
};

const workFilters = [
  { id: "work-abai-zholy", title: "«Абай жолы»" },
  { id: "work-kokserek", title: "«Көксерек»" },
  { id: "work-enlik-kebek", title: "«Еңлік-Кебек»" },
  { id: "work-korgansyzdyn-kuni", title: "«Қорғансыздың күні»" },
  { id: "work-karash-karash", title: "«Қараш-Қараш оқиғасы»" },
  { id: "work-kily-zaman", title: "«Қилы заман»" }
];

function placeTitle(place: MapLocationEntity, locale: Locale) {
  return locale === "kz" ? place.title_kz : place.title_ru;
}

function PlaceCard({ place, locale }: { place: MapLocationEntity; locale: Locale }) {
  const [videoOpen, setVideoOpen] = useState(false);
  const kz = locale === "kz";
  const title = placeTitle(place, locale);
  const media = museumMedia[place.id];

  return (
    <article className="museum-card space-y-4 rounded-2xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-brass-light">
          {place.type === "biographical" ? (kz ? "Өмірбаяндық мекен" : "Биографическое место") : (kz ? "Шығармадағы мекен" : "Место в произведении")}
        </span>
        <span className="text-parchment-muted">{place.period}</span>
      </div>
      <h2 className="font-serif text-2xl font-bold text-parchment sm:text-3xl">{title}</h2>
      <p className="leading-relaxed text-parchment-muted">{kz ? place.description_kz : place.description_ru}</p>
      {media ? (
        <>
          <figure>
            <img className="aspect-[16/9] w-full rounded-xl object-cover" src={publicPath(`/images/${media.image}.webp`)} alt={title} />
            <figcaption className="mt-2 text-sm text-parchment-muted">
              <a className="underline" target="_blank" rel="noreferrer" href={`https://commons.wikimedia.org/wiki/File:${media.photoSource}`}>{media.credit}</a>
              {" · "}
              <a className="underline" target="_blank" rel="noreferrer" href={`https://creativecommons.org/licenses/by-sa/${media.license}/`}>CC BY-SA {media.license}</a>
            </figcaption>
          </figure>
          <button type="button" onClick={() => setVideoOpen(!videoOpen)} aria-expanded={videoOpen} className="site-button site-button-outline w-full">
            <Video size={18} />{videoOpen ? (kz ? "Бейнені жабу" : "Закрыть видео") : (kz ? "Бейнематериалды көру" : "Смотреть видео")}
          </button>
          {videoOpen && (
            <div className="space-y-2">
              <iframe className="aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${media.video}`} title={title} allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
              <a className="text-sm text-brass-light underline" href={`https://www.youtube.com/watch?v=${media.video}`} target="_blank" rel="noreferrer">{kz ? "YouTube-та ашу" : "Открыть на YouTube"}</a>
            </div>
          )}
        </>
      ) : (
        <a className="inline-flex items-center gap-2 text-sm text-brass-light underline" target="_blank" rel="noreferrer"
          href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=12/${place.lat}/${place.lng}`}>
          {kz ? "Мекенді OpenStreetMap-та көру" : "Посмотреть место на OpenStreetMap"}
        </a>
      )}
    </article>
  );
}

export default function DigitalMapPage() {
  const { locale } = useApp();
  const kz = locale === "kz";
  const [locations, setLocations] = useState<MapLocationEntity[]>([]);
  const [routes, setRoutes] = useState<MapRouteEntity[]>([homecomingRoute]);
  const [mode, setMode] = useState<"route" | "places">("route");
  const [typeFilter, setTypeFilter] = useState<"all" | "biographical" | "literary">("all");
  const [workFilter, setWorkFilter] = useState("all");
  const [selectedLocationId, setSelectedLocationId] = useState("loc-zhidebai");
  const [activeRouteId, setActiveRouteId] = useState(homecomingRoute.id);
  const [routeProgress, setRouteProgress] = useState(0);
  const [routePlaying, setRoutePlaying] = useState(false);
  const [detailed, setDetailed] = useState(false);
  const [viewRevision, setViewRevision] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">("loading");

  useEffect(() => {
    if (loadState !== "loading") return;
    const controller = new AbortController();
    fetchPublicContent("/api/map", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load atlas data");
        return response.json();
      })
      .then((data: { locations: MapLocationEntity[]; routes: MapRouteEntity[] }) => {
        setLocations(data.locations);
        setRoutes(data.routes.length ? data.routes : [homecomingRoute]);
        setLoadState("loaded");
      })
      .catch(() => { if (!controller.signal.aborted) setLoadState("error"); });
    return () => controller.abort();
  }, [loadState]);

  useEffect(() => {
    if (!routePlaying) return;
    const timer = window.setInterval(() => setRouteProgress((progress) => Math.min(1, progress + 0.006)), 75);
    return () => window.clearInterval(timer);
  }, [routePlaying]);

  useEffect(() => {
    if (routeProgress >= 1) setRoutePlaying(false);
  }, [routeProgress]);

  const activeRoute = mode === "route" ? routes.find((route) => route.id === activeRouteId) ?? routes[0] : null;
  const lastIndex = Math.max(0, (activeRoute?.coordinates.length ?? 1) - 1);
  const stopIndex = Math.min(lastIndex, Math.floor(routeProgress * lastIndex + 0.0001));
  const waypointNames = activeRoute ? (kz ? activeRoute.waypoints_kz : activeRoute.waypoints_ru) : [];
  const isHomecoming = activeRoute?.id === homecomingRoute.id;
  const story = isHomecoming ? homecomingStops[stopIndex] : null;
  const stopPoint = activeRoute?.coordinates[stopIndex];

  const filteredLocations = useMemo(() => locations.filter((place) =>
    (typeFilter === "all" || typeFilter === place.type) && (workFilter === "all" || workFilter === place.work_id)
  ), [locations, typeFilter, workFilter]);
  const selectedPlace = filteredLocations.find((place) => place.id === selectedLocationId) ?? filteredLocations[0];
  const matchedStop = stopPoint && locations.find((place) => Math.abs(place.lat - stopPoint[0]) < 0.001 && Math.abs(place.lng - stopPoint[1]) < 0.001);

  const selectLocation = useCallback((place: MapLocationEntity) => setSelectedLocationId(place.id), []);
  const selectStop = useCallback((index: number) => {
    setRoutePlaying(false);
    setRouteProgress(lastIndex ? index / lastIndex : 0);
  }, [lastIndex]);

  const openPlace = (place: MapLocationEntity) => {
    setTypeFilter("all");
    setWorkFilter("all");
    setSelectedLocationId(place.id);
    setRoutePlaying(false);
    setMode("places");
  };

  const switchMode = (value: "route" | "places") => {
    setRoutePlaying(false);
    setMode(value);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="font-serif text-4xl font-bold leading-tight text-parchment sm:text-5xl">
          {kz ? "Әуезов әлемінің картасы" : "Карта мира Ауэзова"}
        </h1>
        <p className="mt-2 text-parchment-muted">
          {kz ? "Маршрутты аялдамалармен өтіңіз немесе картадан жеке мекенді таңдаңыз." : "Пройдите маршрут по остановкам или выберите отдельное место на карте."}
        </p>
      </header>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={kz ? "Карта режимі" : "Режим карты"}>
        <button type="button" className={mode === "route" ? "site-button site-button-gold" : "site-button site-button-outline"}
          aria-pressed={mode === "route"} onClick={() => switchMode("route")}>
          <Route size={18} />{kz ? "Маршруттар" : "Маршруты"}
        </button>
        <button type="button" className={mode === "places" ? "site-button site-button-gold" : "site-button site-button-outline"}
          aria-pressed={mode === "places"} onClick={() => switchMode("places")}>
          <MapPin size={18} />{kz ? "Мекендер" : "Места"}
        </button>
      </div>

      {loadState === "error" && (
        <p className="mt-3 text-sm text-brass-light" role="status">
          {kz ? "Мекендер тізімі жүктелмеді." : "Список мест не загрузился."}{" "}
          <button className="underline" type="button" onClick={() => setLoadState("loading")}>{kz ? "Қайталау" : "Повторить"}</button>
        </p>
      )}

      {activeRoute ? (
        <section aria-label={kz ? "Маршрутты басқару" : "Управление маршрутом"} className="mt-4 space-y-3 rounded-2xl border border-brass/30 bg-obsidian-light p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold text-parchment">
              Маршрут
              <select value={activeRoute.id} onChange={(event) => {
                setActiveRouteId(event.target.value);
                setRouteProgress(0);
                setRoutePlaying(false);
              }} className="min-h-11 w-full min-w-0 rounded-lg border border-brass/35 bg-obsidian px-3 text-sm text-parchment">
                {routes.map((route) => <option key={route.id} value={route.id}>{kz ? route.title_kz : route.title_ru}</option>)}
              </select>
            </label>
            <button type="button" disabled={!lastIndex} onClick={() => {
              if (routePlaying) {
                setRoutePlaying(false);
              } else {
                if (routeProgress >= 1) setRouteProgress(0);
                setRoutePlaying(true);
              }
            }} className="site-button site-button-outline disabled:opacity-50">
              {routePlaying ? <Pause size={17} /> : <Play size={17} />}
              {routePlaying ? (kz ? "Кідірту" : "Пауза") : (kz ? "Жолды ойнату" : "Воспроизвести маршрут")}
            </button>
          </div>

          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
            {waypointNames.map((name, index) => (
              <li key={index} className="min-w-0">
                <button type="button" aria-pressed={stopIndex === index} onClick={() => selectStop(index)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm leading-tight ${stopIndex === index ? "border-brass bg-brass/20 text-parchment" : "border-brass/25 text-parchment-muted hover:border-brass/65"}`}>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full border border-brass/50 font-semibold ${stopIndex === index ? "bg-brass text-obsidian" : "text-brass-light"}`}>{index + 1}</span>
                  <span>{name}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brass/30 bg-obsidian-light p-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={kz ? "Мекеннің түрі" : "Тип места"}>
            {([
              ["all", "Барлығы", "Все"],
              ["biographical", "Өмірбаяндық", "Биография"],
              ["literary", "Шығармадағы", "Произведения"]
            ] as const).map(([id, labelKz, labelRu]) => (
              <button key={id} type="button" aria-pressed={typeFilter === id} onClick={() => setTypeFilter(id)}
                className={`min-h-10 rounded-lg border px-3 text-sm ${typeFilter === id ? "border-brass bg-brass font-semibold text-obsidian" : "border-brass/30 text-parchment hover:bg-brass/15"}`}>
                {kz ? labelKz : labelRu}
              </button>
            ))}
          </div>
          <select aria-label={kz ? "Шығарма" : "Произведение"} value={workFilter} onChange={(event) => setWorkFilter(event.target.value)}
            className="min-h-10 max-w-full rounded-lg border border-brass/30 bg-obsidian px-3 text-sm text-parchment">
            <option value="all">{kz ? "Барлық шығармалар" : "Все произведения"}</option>
            {workFilters.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </select>
        </div>
      )}

      <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg border border-brass/35 p-0.5" role="group" aria-label={kz ? "Карта қабаты" : "Подложка карты"}>
              <button type="button" aria-pressed={!detailed} onClick={() => setDetailed(false)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold ${!detailed ? "bg-brass text-obsidian" : "text-brass-light hover:bg-brass/15"}`}>
                <Compass size={15} />Офлайн
              </button>
              <button type="button" aria-pressed={detailed} onClick={() => setDetailed(true)} className={`min-h-10 rounded-md px-2.5 text-sm font-semibold ${detailed ? "bg-brass text-obsidian" : "text-brass-light hover:bg-brass/15"}`}>
                {kz ? "Толық · онлайн" : "Подробная · онлайн"}
              </button>
            </div>
            <button type="button" onClick={() => setViewRevision((revision) => revision + 1)}
              className="min-h-11 px-2 text-sm font-semibold text-brass-light underline">
              {activeRoute ? (kz ? "Бүкіл маршрутты көрсету" : "Показать весь маршрут") : (kz ? "Барлық мекенді көрсету" : "Показать все места")}
            </button>
          </div>
          <AuezovMapCanvas
            locations={mode === "places" ? filteredLocations : noPlaces}
            activeRoute={activeRoute}
            routeProgress={routeProgress}
            stopIndex={stopIndex}
            selectedLocationId={mode === "places" ? selectedPlace?.id ?? null : null}
            detailed={detailed}
            viewRevision={viewRevision}
            locale={locale}
            onSelectLocation={selectLocation}
            onSelectStop={selectStop}
          />
          {isHomecoming && (
            <p className="text-sm leading-relaxed text-parchment-muted">
              {kz ? "Қорық, Есембай жырасы мен Көлқайнардың картадағы орны шартты түрде берілген." : "Положения Корыка, оврага Есембая и Колькайнара на учебной схеме условны."}
            </p>
          )}
          {mode === "places" && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-parchment-muted">
              <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-parchment/70 bg-[#294f43]" aria-hidden="true" />{kz ? "Өмірбаяндық мекен" : "Биографическое место"}</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border border-parchment/70 bg-[#e1b778]" aria-hidden="true" />{kz ? "Шығармадағы мекен" : "Место в произведении"}</span>
            </div>
          )}
          {mode === "places" && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={kz ? "Картадағы мекендер" : "Места на карте"}>
              {filteredLocations.map((place) => (
                <button type="button" key={place.id} aria-pressed={selectedPlace?.id === place.id} onClick={() => selectLocation(place)}
                  className={`min-h-10 rounded-lg border border-brass/35 px-3 py-1.5 text-left text-sm ${selectedPlace?.id === place.id ? "bg-brass font-semibold text-obsidian" : "text-parchment hover:bg-brass/15"}`}>
                  {placeTitle(place, locale)}
                </button>
              ))}
              {!filteredLocations.length && loadState === "loaded" && (
                <p className="text-sm text-parchment-muted">{kz ? "Бұл сүзгіде мекен табылмады." : "По выбранным фильтрам мест нет."}</p>
              )}
            </div>
          )}
        </div>

        <aside className="min-w-0 lg:mt-[56px]">
          {activeRoute ? (
            <article className="museum-card space-y-4 rounded-2xl p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-brass-light">
                <span>{kz ? "Аялдама" : "Остановка"} {stopIndex + 1} / {waypointNames.length}</span>
                <span>{story?.approximate ? (kz ? "Шартты орын" : "Условная отметка") : activeRoute.period}</span>
              </div>
              <div aria-live={routePlaying ? "off" : "polite"} className="space-y-3">
                <h2 className="font-serif text-2xl font-bold text-parchment sm:text-3xl">{waypointNames[stopIndex]}</h2>
                {(story || matchedStop) && (
                  <p className="leading-relaxed text-parchment-muted">{story?.description[locale] ?? (kz ? matchedStop?.description_kz : matchedStop?.description_ru)}</p>
                )}
              </div>
              {story?.image && (
                <figure>
                  <img className="aspect-[16/9] w-full rounded-xl object-cover" src={story.image} alt="" />
                  <figcaption className="mt-1.5 text-sm text-parchment-muted">{kz ? "Көркем иллюстрация" : "Художественная иллюстрация"}</figcaption>
                </figure>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={stopIndex === 0} onClick={() => selectStop(stopIndex - 1)} className="site-button site-button-outline disabled:opacity-40">
                  {kz ? "Алдыңғы" : "Предыдущая"}
                </button>
                <button type="button" disabled={stopIndex === lastIndex} onClick={() => selectStop(stopIndex + 1)} className="site-button site-button-gold disabled:opacity-40">
                  {kz ? "Келесі" : "Следующая"}
                </button>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-3 border-t border-brass/25 pt-3 text-sm text-brass-light">
                {story && <a href={story.source} target="_blank" rel="noreferrer" className="underline">{kz ? "Тараудан үзінді" : "Отрывок из главы"}</a>}
                {matchedStop && <button type="button" onClick={() => openPlace(matchedStop)} className="text-left underline">{kz ? "Мекен туралы" : "Карточка места"}</button>}
                {isHomecoming && <Link href="/lessons?stage=3" className="inline-flex items-center gap-1.5 underline"><BookOpen size={16} />{kz ? "Бейнесабақ" : "Видеоурок"}</Link>}
              </div>
            </article>
          ) : selectedPlace ? <PlaceCard key={selectedPlace.id} place={selectedPlace} locale={locale} /> : null}
        </aside>
      </div>
    </div>
  );
}
