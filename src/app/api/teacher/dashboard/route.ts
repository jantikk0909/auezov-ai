import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb, logAuditAction } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

export async function GET() {
  const db = getDb();

  const groups = db
    .prepare(
      `SELECT g.*, (SELECT COUNT(*) FROM users u WHERE u.group_id = g.id) as student_count
       FROM groups g
       ORDER BY g.grade DESC`
    )
    .all() as Record<string, unknown>[];

  const students = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.xp, u.level, COALESCE(g.name, '11 «А»') as group_name,
              COALESCE((SELECT ROUND(AVG(s.score)) FROM submissions s WHERE s.user_id = u.id), 0) as avg_score,
              (SELECT COUNT(*) FROM submissions s WHERE s.user_id = u.id) as attempts_count
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN groups g ON g.id = u.group_id
       WHERE r.code = 'student'
       ORDER BY u.xp DESC`
    )
    .all() as Record<string, unknown>[];

  const submissions = db
    .prepare(
      `SELECT s.*, u.full_name, q.title_kz as quiz_title_kz, q.title_ru as quiz_title_ru
       FROM submissions s
       JOIN users u ON u.id = s.user_id
       JOIN quizzes q ON q.id = s.quiz_id
       ORDER BY s.created_at DESC
       LIMIT 30`
    )
    .all() as Record<string, unknown>[];

  // Построение тепловой карты сложных тем (где ошибается большинство учеников)
  const topicErrors: Record<string, number> = {};
  const formattedSubmissions = submissions.map((s) => {
    const parsed = JSON.parse(String(s.answers_json || "{}"));
    for (const wt of parsed.wrongTopics || []) {
      topicErrors[wt] = (topicErrors[wt] || 0) + 1;
    }
    return {
      id: s.id,
      studentName: s.full_name,
      quiz_title_kz: s.quiz_title_kz,
      quiz_title_ru: s.quiz_title_ru,
      score: Number(s.score),
      essayText: parsed.essayText || null,
      pasteDetected: Boolean(s.paste_detected),
      pasteCount: Number(s.paste_count || 0),
      aiFeedback: s.ai_feedback,
      teacherFeedback: s.teacher_feedback,
      teacherGrade: s.teacher_grade,
      createdAt: s.created_at
    };
  });

  const heatmap = Object.entries(topicErrors)
    .map(([topic, errors]) => ({ topic, errors }))
    .sort((a, b) => b.errors - a.errors);

  const avgClassScore =
    formattedSubmissions.length > 0
      ? Math.round(
          formattedSubmissions.reduce((acc, s) => acc + s.score, 0) /
            formattedSubmissions.length
        )
      : 0;

  return NextResponse.json({
    groups,
    students,
    submissions: formattedSubmissions,
    heatmap,
    summary: {
      totalStudents: students.length,
      totalSubmissions: formattedSubmissions.length,
      avgClassScore
    }
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const actorName = session?.fullName || "Гүлнәр Қасымқызы (Ф.ғ.м.)";
  const userId = session?.userId || "user-teacher-demo";

  const body = await req.json();
  const { action } = body as { action: string };
  const db = getDb();

  if (action === "grade_essay") {
    const { submissionId, grade, feedback } = body as {
      submissionId: string;
      grade: number;
      feedback: string;
    };
    db.prepare(
      "UPDATE submissions SET teacher_grade = ?, teacher_feedback = ? WHERE id = ?"
    ).run(Number(grade), feedback || "", submissionId);

    logAuditAction(userId, actorName, `Эссе тексеріліп, баға қойылды (${grade} б.)`, `submission:${submissionId}`);
    return NextResponse.json({ ok: true });
  }

  if (action === "create_group") {
    const { name, grade } = body as { name: string; grade: number };
    const id = `group-${crypto.randomUUID().slice(0, 6)}`;
    const invite = `AW-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    db.prepare(
      "INSERT INTO groups (id, name, grade, teacher_id, invite_code, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(id, name, Number(grade || 10), userId, invite, new Date().toISOString());
    return NextResponse.json({ ok: true, inviteCode: invite });
  }

  if (action === "create_lesson") {
    const { title_kz, title_ru, work_id, grade, deadline } = body as {
      title_kz: string;
      title_ru: string;
      work_id: string;
      grade: number;
      deadline?: string;
    };
    const id = `lesson-${crypto.randomUUID().slice(0, 8)}`;
    const slug = `custom-${Date.now()}`;
    const defaultStages = [
      { stageNumber: 1, code: "intro", title_kz: "1-кезең. Кіріспе тизер", title_ru: "Этап 1. Введение", body_kz: title_kz, body_ru: title_ru },
      { stageNumber: 2, code: "context", title_kz: "2-кезең. Тарихи контекст", title_ru: "Этап 2. Контекст эпохи", body_kz: "Дәуір сипаттамасы мен дереккөздер.", body_ru: "Историческая справка по теме урока." },
      { stageNumber: 3, code: "multimedia", title_kz: "3-кезең. Мультимедиа", title_ru: "Этап 3. Аудиоталдау", body_kz: "Үзінді тыңдау.", body_ru: "Аудиоразбор текста." },
      { stageNumber: 4, code: "character_graph", title_kz: "4-кезең. Кейіпкерлер графы", title_ru: "Этап 4. Граф героев", body_kz: "Образдар байланысы.", body_ru: "Схема взаимоотношений." },
      { stageNumber: 5, code: "climax", title_kz: "5-кезең. Шарықтау шегі", title_ru: "Этап 5. Кульминация", body_kz: "Негізгі тартысты талдау.", body_ru: "Разбор кульминации." },
      { stageNumber: 6, code: "practice", title_kz: "6-кезең. Тренажёр", title_ru: "Этап 6. Тренажёр", body_kz: "Интерактивті жаттығулар.", body_ru: "Практические задания." },
      { stageNumber: 7, code: "final_test", title_kz: "7-кезең. Қорытынды тест", title_ru: "Этап 7. Итоговый тест", body_kz: "Бақылау тесті.", body_ru: "Итоговая проверка." },
      { stageNumber: 8, code: "feedback", title_kz: "8-кезең. Кері байланыс", title_ru: "Этап 8. Итоги и XP", body_kz: "Ұпай мен ұсыныстар.", body_ru: "Рекомендации и XP." }
    ];

    db.prepare(
      `INSERT INTO lessons (id, slug, work_id, author_id, title_kz, title_ru, grade, duration_min, deadline, stages_json, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, 45, ?, ?, 1)`
    ).run(
      id,
      slug,
      work_id || "work-abai-zholy",
      userId,
      title_kz,
      title_ru || title_kz,
      Number(grade || 11),
      deadline || null,
      JSON.stringify(defaultStages)
    );

    logAuditAction(userId, actorName, `Жаңа мультимедиалық сабақ жарияланды: ${title_kz}`, `lesson:${id}`);
    return NextResponse.json({ ok: true, lessonId: id });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
