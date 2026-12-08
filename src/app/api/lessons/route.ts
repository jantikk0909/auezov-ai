import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const lessons = db
    .prepare("SELECT * FROM lessons WHERE is_published = 1 ORDER BY grade DESC")
    .all() as Record<string, unknown>[];

  const quizzes = db
    .prepare("SELECT * FROM quizzes")
    .all() as Record<string, unknown>[];

  const characters = db
    .prepare("SELECT * FROM characters")
    .all() as Record<string, unknown>[];

  return NextResponse.json({
    lessons: lessons.map((l) => ({
      id: l.id,
      slug: l.slug,
      work_id: l.work_id,
      author_id: l.author_id,
      title_kz: l.title_kz,
      title_ru: l.title_ru,
      grade: l.grade,
      duration_min: l.duration_min,
      deadline: l.deadline,
      stages: JSON.parse(String(l.stages_json || "[]")),
      is_published: Boolean(l.is_published)
    })),
    quizzes,
    characters: characters.map((c) => ({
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
