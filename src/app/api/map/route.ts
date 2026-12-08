import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { homecomingRoute } from "@/lib/map/homecoming";

export async function GET() {
  const db = getDb();
  const locations = db
    .prepare("SELECT * FROM locations")
    .all() as Record<string, unknown>[];

  const routes = db
    .prepare("SELECT * FROM location_routes")
    .all() as Record<string, unknown>[];

  return NextResponse.json({
    locations: locations.map((loc) => ({
      id: loc.id,
      type: loc.type,
      period: loc.period,
      lat: Number(loc.lat),
      lng: Number(loc.lng),
      title_kz: loc.title_kz,
      title_ru: loc.title_ru,
      description_kz: loc.description_kz,
      description_ru: loc.description_ru,
      quote_kz: loc.quote_kz,
      quote_ru: loc.quote_ru,
      work_id: loc.work_id,
      before_after: JSON.parse(String(loc.before_after_json || "{}"))
    })),
    routes: routes.map((rt) => {
      if (rt.id === homecomingRoute.id) return homecomingRoute;
      const geo = JSON.parse(String(rt.coordinates_geojson || "{}"));
      return {
        id: rt.id,
        title_kz: rt.title_kz,
        title_ru: rt.title_ru,
        period: rt.period,
        route_type: rt.route_type,
        work_id: rt.work_id,
        coordinates: geo.coordinates || [],
        waypoints_kz: geo.waypoints_kz || [],
        waypoints_ru: geo.waypoints_ru || []
      };
    })
  });
}
