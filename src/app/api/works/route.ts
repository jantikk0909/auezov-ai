import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  const db = getDb();

  if (slug) {
    const row = db
      .prepare("SELECT * FROM works WHERE slug = ?")
      .get(slug) as Record<string, unknown> | undefined;
    if (!row) {
      return NextResponse.json({ error: "Work not found" }, { status: 404 });
    }
    const chars = db
      .prepare("SELECT * FROM characters WHERE work_id = ?")
      .all(String(row.id)) as Record<string, unknown>[];

    return NextResponse.json({
      work: {
        id: row.id,
        slug: row.slug,
        title_kz: row.title_kz,
        title_ru: row.title_ru,
        genre_kz: row.genre_kz,
        genre_ru: row.genre_ru,
        year_written: row.year_written,
        grade: row.grade,
        is_full_mvp: Boolean(row.is_full_mvp),
        goso_goals: JSON.parse(String(row.goso_goals_json || "{}")),
        history: JSON.parse(String(row.history_json || "{}")),
        summary: JSON.parse(String(row.summary_json || "{}")),
        analysis: JSON.parse(String(row.analysis_json || "{}")),
        chapters: JSON.parse(String(row.chapters_json || "[]")),
        glossary: JSON.parse(String(row.glossary_json || "[]"))
      },
      characters: chars.map((c) => ({
        id: c.id,
        work_id: c.work_id,
        name_kz: c.name_kz,
        name_ru: c.name_ru,
        archetype_kz: c.archetype_kz,
        archetype_ru: c.archetype_ru,
        bio_kz: c.bio_kz,
        bio_ru: c.bio_ru,
        quotes: JSON.parse(String(c.quotes_json || "[]")),
        relations: JSON.parse(String(c.relations_json || "[]"))
      }))
    });
  }

  const rows = db
    .prepare("SELECT * FROM works ORDER BY is_full_mvp DESC, grade ASC")
    .all() as Record<string, unknown>[];

  return NextResponse.json({
    works: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title_kz: row.title_kz,
      title_ru: row.title_ru,
      genre_kz: row.genre_kz,
      genre_ru: row.genre_ru,
      year_written: row.year_written,
      grade: row.grade,
      is_full_mvp: Boolean(row.is_full_mvp),
      goso_goals: JSON.parse(String(row.goso_goals_json || "{}")),
      summary: JSON.parse(String(row.summary_json || "{}"))
    }))
  });
}
