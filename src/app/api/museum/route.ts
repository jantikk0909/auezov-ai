import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { museumRoomDesign } from "@/lib/museum/room-design";

export async function GET() {
  const db = getDb();
  const rooms = db
    .prepare("SELECT * FROM museum_rooms ORDER BY order_index ASC")
    .all() as Record<string, unknown>[];

  const exhibits = db
    .prepare("SELECT * FROM exhibits")
    .all() as Record<string, unknown>[];

  return NextResponse.json({
    rooms: rooms.map((r) => ({
      id: r.id,
      slug: r.slug,
      title_kz: r.title_kz,
      title_ru: r.title_ru,
      subtitle_kz: r.subtitle_kz,
      subtitle_ru: r.subtitle_ru,
      scene_url: r.scene_url,
      has_full_3d: Boolean(museumRoomDesign(String(r.slug)) || r.has_full_3d),
      order_index: Number(r.order_index)
    })),
    exhibits: exhibits.map((ex) => {
      const parsed = JSON.parse(String(ex.coords_3d || '{"coords":[0,1.2,0],"shape":"manuscript"}'));
      return {
        id: ex.id,
        room_id: ex.room_id,
        title_kz: ex.title_kz,
        title_ru: ex.title_ru,
        year_label: ex.year_label,
        description_kz: ex.description_kz,
        description_ru: ex.description_ru,
        transcript_kz: ex.transcript_kz,
        transcript_ru: ex.transcript_ru,
        fact_type: ex.fact_type,
        coords_3d: parsed.coords || [0, 1.25, -2.5],
        artifactShape: parsed.shape || "manuscript"
      };
    })
  });
}
