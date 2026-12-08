import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { computeLevelFromXp } from "@/lib/db/vector-math";

export async function GET() {
  const session = await getServerSession();
  const userId = session?.userId || "user-student-demo";
  const db = getDb();

  const user = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.xp, u.level, u.bookmarks_json, g.name as group_name
       FROM users u
       LEFT JOIN groups g ON g.id = u.group_id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!user) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const xp = Number(user.xp || 0);
  const levelInfo = computeLevelFromXp(xp);

  const allAchievements = db
    .prepare("SELECT * FROM achievements")
    .all() as Record<string, unknown>[];

  const earnedIds = new Set(
    (
      db
        .prepare("SELECT achievement_id FROM user_achievements WHERE user_id = ?")
        .all(userId) as { achievement_id: string }[]
    ).map((r) => r.achievement_id)
  );

  const progressRows = db
    .prepare(
      `SELECT l.id as lesson_id, l.slug, l.title_kz, l.title_ru, l.grade,
              COALESCE(p.percent, 0) as percent, COALESCE(p.status, 'not_started') as status
       FROM lessons l
       LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = ?
       ORDER BY l.grade DESC`
    )
    .all(userId) as Record<string, unknown>[];

  const submissions = db
    .prepare(
      `SELECT s.*, q.title_kz as quiz_title_kz, q.title_ru as quiz_title_ru
       FROM submissions s
       JOIN quizzes q ON q.id = s.quiz_id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`
    )
    .all(userId) as Record<string, unknown>[];

  const wrongTopicsSet = new Set<string>();
  const formattedSubs = submissions.map((s) => {
    const parsedAns = JSON.parse(String(s.answers_json || "{}"));
    for (const wt of parsedAns.wrongTopics || []) {
      wrongTopicsSet.add(String(wt));
    }
    return {
      id: s.id,
      quiz_title_kz: s.quiz_title_kz,
      quiz_title_ru: s.quiz_title_ru,
      score: Number(s.score),
      essayText: parsedAns.essayText || null,
      ai_feedback: s.ai_feedback,
      teacher_feedback: s.teacher_feedback,
      teacher_grade: s.teacher_grade,
      paste_detected: Boolean(s.paste_detected),
      created_at: s.created_at
    };
  });

  return NextResponse.json({
    profile: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      groupName: user.group_name || "11 «А» сыныбы",
      xp,
      level_kz: levelInfo.kz,
      level_ru: levelInfo.ru,
      nextThreshold: levelInfo.nextThreshold,
      bookmarks: JSON.parse(String(user.bookmarks_json || "[]"))
    },
    achievements: allAchievements.map((a) => ({
      ...a,
      earned: earnedIds.has(String(a.id))
    })),
    progress: progressRows,
    submissions: formattedSubs,
    recommendations: Array.from(wrongTopicsSet)
  });
}
