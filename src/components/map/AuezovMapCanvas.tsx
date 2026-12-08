"use client";

import { publicPath } from "@/lib/browser/visitor";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection, Geometry } from "geojson";
import type { Locale, MapLocationEntity, MapRouteEntity } from "@/types/platform";

type Coordinates = [number, number];

interface AuezovMapCanvasProps {
  locations: MapLocationEntity[];
  activeRoute: MapRouteEntity | null;
  routeProgress: number;
  stopIndex: number;
  selectedLocationId: string | null;
  detailed: boolean;
  viewRevision: number;
  locale: Locale;
  onSelectLocation: (location: MapLocationEntity) => void;
  onSelectStop: (index: number) => void;
}

const geoLabels: { point: Coordinates; kz: string; ru: string; regional?: boolean }[] = [
  { point: [48.5, 66.4], kz: "Қазақстан", ru: "Казахстан" },
  { point: [56.4, 72], kz: "Ресей", ru: "Россия" },
  { point: [42.4, 90.5], kz: "Қытай", ru: "Китай" },
  { point: [42.2, 63.2], kz: "Өзбекстан", ru: "Узбекистан" },
  { point: [46.14, 75.48], kz: "Балқаш", ru: "Балхаш", regional: true },
  { point: [48.83, 79.02], kz: "Шыңғыстау", ru: "Чингистау", regional: true }
];

function textIcon(text: string, style: string, width = 28, height = 28) {
  const span = document.createElement("span");
  span.textContent = text;
  return L.divIcon({ className: style, html: span, iconSize: [width, height], iconAnchor: [width / 2, height / 2] });
}

export default function AuezovMapCanvas({
  locations,
  activeRoute,
  routeProgress,
  stopIndex,
  selectedLocationId,
  detailed,
  viewRevision,
  locale,
  onSelectLocation,
  onSelectStop
}: AuezovMapCanvasProps) {
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map | null>(null);
  const tileLayer = useRef<L.TileLayer | null>(null);
  const placesLayer = useRef<L.LayerGroup | null>(null);
  const stopsLayer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const progressPath = useRef<{ line: L.Polyline; cursor: L.CircleMarker } | null>(null);

  useEffect(() => {
    if (!element.current) return;
    const abort = new AbortController();
    const map = L.map(element.current, {
      center: [49.8, 79.8],
      zoom: 7,
      minZoom: 3,
      maxZoom: 10,
      scrollWheelZoom: false
    });
    instance.current = map;
    map.createPane("atlas-geography").style.zIndex = "240";
    tileLayer.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      className: "auezov-dark-tiles",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
    routeLayer.current = L.layerGroup().addTo(map);
    placesLayer.current = L.layerGroup().addTo(map);
    stopsLayer.current = L.layerGroup().addTo(map);
    L.control.scale({ imperial: false }).addTo(map);

    fetch(publicPath("/maps/eurasia.geojson"), { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Base map not available");
        return response.json() as Promise<FeatureCollection<Geometry, { kind: string; kazakhstan?: boolean }>>;
      })
      .then((data) => {
        if (abort.signal.aborted) return;
        L.geoJSON(data, {
          pane: "atlas-geography",
          interactive: false,
          attribution: '<a href="https://www.naturalearthdata.com/">Natural Earth</a>',
          style: (feature) => {
            switch (feature?.properties.kind) {
              case "river":
                return { color: "#648e9c", opacity: 0.79, weight: 1.05 };
              case "lake":
                return { color: "#6e97a0", weight: 0.8, fillColor: "#172b37", fillOpacity: 1 };
              default:
                return {
                  color: "#61796b",
                  weight: 1,
                  opacity: 0.78,
                  fillColor: feature?.properties.kazakhstan ? "#344940" : "#293e38",
                  fillOpacity: 1
                };
            }
          }
        }).addTo(map);
      })
      .catch(() => { /* The routes and place markers are still available on the grid. */ });

    return () => {
      abort.abort();
      map.remove();
      instance.current = null;
      progressPath.current = null;
    };
  }, []);

  useEffect(() => {
    const map = instance.current;
    const tiles = tileLayer.current;
    if (!map || !tiles) return;
    const boundaries = map.getPane("atlas-geography");
    if (boundaries) boundaries.style.display = detailed ? "none" : "";
    map.setMaxZoom(detailed ? 14 : 10);
    if (detailed) tiles.addTo(map);
    else tiles.remove();
  }, [detailed]);

  useEffect(() => {
    const map = instance.current;
    if (!map || detailed) return;
    const layer = L.layerGroup().addTo(map);

    const setLabels = () => {
      layer.clearLayers();
      const regional = map.getZoom() >= 6;
      for (const label of geoLabels) {
        if (Boolean(label.regional) !== regional) continue;
        L.marker(label.point, {
          icon: textIcon(label[locale], "atlas-geography-label", 110, 22),
          interactive: false,
          keyboard: false
        }).addTo(layer);
      }
    };

    setLabels();
    map.on("zoomend", setLabels);
    return () => {
      map.off("zoomend", setLabels);
      layer.remove();
    };
  }, [detailed, locale]);

  useEffect(() => {
    const map = instance.current;
    if (!map) return;
    const points = activeRoute?.coordinates ?? locations.map(({ lat, lng }): Coordinates => [lat, lng]);
    if (points.length < 2) return;
    map.fitBounds(L.latLngBounds(points), { padding: [48, 43], animate: false, maxZoom: 8 });
  }, [activeRoute, locations, viewRevision]);

  const selectedLocation = locations.find((location) => location.id === selectedLocationId);
  useEffect(() => {
    if (selectedLocation) instance.current?.panInside([selectedLocation.lat, selectedLocation.lng], {
      padding: [47, 42],
      animate: false
    });
  }, [selectedLocation]);

  useEffect(() => {
    const group = placesLayer.current;
    if (!group) return;
    group.clearLayers();
    for (const loc of locations) {
      const title = locale === "kz" ? loc.title_kz : loc.title_ru;
      const style = "atlas-pin atlas-pin-" + loc.type + (loc.id === selectedLocationId ? " atlas-pin-active" : "");
      const marker = L.marker([loc.lat, loc.lng], { icon: textIcon("•", style), title, alt: title });
      const tooltip = document.createElement("span");
      tooltip.textContent = title;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -15] });
      marker.on("click", () => onSelectLocation(loc)).addTo(group);
    }
  }, [locations, selectedLocationId, locale, onSelectLocation]);

  useEffect(() => {
    const group = routeLayer.current;
    if (!group) return;
    group.clearLayers();
    progressPath.current = null;
    if (!activeRoute || activeRoute.coordinates.length < 2) return;

    L.polyline(activeRoute.coordinates, { color: "#f5d79c", weight: 3, opacity: 0.7, dashArray: "8 7", interactive: false }).addTo(group);
    const line = L.polyline([], { color: "#f3c674", weight: 4, interactive: false }).addTo(group);
    const cursor = L.circleMarker(activeRoute.coordinates[0], {
      color: "#17232e", weight: 2, radius: 6, fillColor: "#fbe6bb", fillOpacity: 1, interactive: false
    }).addTo(group);
    progressPath.current = { line, cursor };
  }, [activeRoute]);

  useEffect(() => {
    const paths = progressPath.current;
    const points = activeRoute?.coordinates;
    if (!points || !paths) return;

    const segments = points.length - 1;
    const position = Math.max(0, Math.min(1, routeProgress)) * segments;
    const index = Math.min(segments - 1, Math.floor(position));
    const [lat, lng] = points[index];
    const [nextLat, nextLng] = points[index + 1];
    const fraction = position - index;
    const current: Coordinates = [lat + (nextLat - lat) * fraction, lng + (nextLng - lng) * fraction];
    paths.line.setLatLngs([...points.slice(0, index + 1), current]);
    paths.cursor.setLatLng(current);
  }, [activeRoute, routeProgress]);

  useEffect(() => {
    const group = stopsLayer.current;
    if (!group) return;
    group.clearLayers();
    if (!activeRoute) return;
    const names = locale === "kz" ? activeRoute.waypoints_kz : activeRoute.waypoints_ru;

    activeRoute.coordinates.forEach((point, index) => {
      const name = (index + 1) + ". " + (names[index] ?? "");
      const active = index === stopIndex;
      const marker = L.marker(point, {
        icon: textIcon(String(index + 1), "atlas-pin atlas-stop" + (active ? " atlas-pin-active" : "")),
        title: name, alt: name, zIndexOffset: active ? 200 : 0
      });
      const tooltip = document.createElement("span");
      tooltip.textContent = name;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -15] });
      marker.on("click", () => onSelectStop(index)).addTo(group);
    });
  }, [activeRoute, stopIndex, locale, onSelectStop]);

  return (
    <div ref={element} role="region" aria-label={locale === "kz" ? "Интерактивті карта" : "Интерактивная карта"}
      className="map-viewport z-0 h-[370px] w-full overflow-hidden rounded-2xl border border-brass/35 sm:h-[480px]" />
  );
}
