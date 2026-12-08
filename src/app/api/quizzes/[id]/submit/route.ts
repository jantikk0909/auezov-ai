import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb, addUserXp } from "@/lib/db";
import { getServerSession, hashAnswerKey } from "@/lib/auth/session";

function evaluateEssayPreliminary(essayText: string, pasteCount: number): {
  scoreRatio: number;
  feedback: string;
} {
  const words = essayText.trim().split(/\s+/).filter(Boolean);
  const lower = essayText.toLowerCase();
  const keyMentions = [
    "абай",
    "құнанбай",
    "кунанбай",
    "зере",
    "ұлжан",
    "улжан",
    "қодар",
    "кодар",
    "бөжей",
    "божей",
    "әділет",
    "справедлив",
    "гуманизм",
    "білім",
    "просвещ"
  ].filter((kw) => lower.includes(kw));

  const lengthScore = Math.min(1, words.length / 45);
  const evidenceScore = Math.min(1, keyMentions.length / 3);
  const ratio = Number((0.45 * lengthScore + 0.55 * evidenceScore).toFixed(2));

  const pasteNote =
    pasteCount > 0
      ? ` [Анти-чит ескертуі: мәтінді көшіріп қою (onPaste) ${pasteCount} рет тіркелді!]`
      : " [Анти-чит: өз қолымен терілген (onPaste: 0)]";

  const feedback =
    words.length < 15
      ? `AI Емтихан бастапқы талдауы: Көлемі тым қысқа (${words.length} сөз). «Қат-қабатта» немесе «Қайтқанда» тарауынан нақты дәлел қосыңыз.${pasteNote}`
      : `AI Емтихан бастапқы талдауы: Сөз саны — ${words.length}. Тірек ұғымдар мен кейіпкерлер қамтылуы: ${keyMentions.length} дәйек. Құрылымы мен аргументациясы мұғалімнің қорытынды бағалауына жіберілді.${pasteNote}`;

  return { scoreRatio: Math.max(0.35, ratio), feedback };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: quizId } = await context.params;
  const session = await getServerSession();
  const userId = session?.userId || "user-student-demo";

  const body = await req.json();
  const { answers, pasteCount = 0 } = body as {
    answers: Record<string, unknown>;
    pasteCount?: number;
  };

  const db = getDb();
  const quiz = db
    .prepare("SELECT * FROM quizzes WHERE id = ?")
    .get(quizId) as { id: string; lesson_id: string; xp_reward: number } | undefined;

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  const rows = db
    .prepare("SELECT * FROM questions WHERE quiz_id = ?")
    .all(quizId) as Record<string, unknown>[];

  let earnedPoints = 0;
  const details: Array<{
    questionId: string;
    topicTag: string;
    isCorrect: boolean;
    explanation_kz: string;
    explanation_ru: string;
  }> = [];
  const wrongTopics: string[] = [];
  let essayTextSaved = "";
  let aiEssayFeedback: string | null = null;

  for (const r of rows) {
    const qId = String(r.id);
    const qType = String(r.question_type);
    const topicTag = String(r.topic_tag);
    const expObj = JSON.parse(String(r.explanation_json || "{}"));
    const canonical = expObj.__canonicalAnswer;
    const userAns = answers?.[qId];

    let isCorrect = false;

    if (qType === "essay") {
      essayTextSaved = String(userAns || "").trim();
      const evalRes = evaluateEssayPreliminary(essayTextSaved, pasteCount);
      aiEssayFeedback = evalRes.feedback;
      earnedPoints += evalRes.scoreRatio;
      isCorrect = evalRes.scoreRatio >= 0.65;
    } else if (qType === "matching" || qType === "drag_drop") {
      if (userAns && typeof userAns === "object" && canonical && typeof canonical === "object") {
        const keys = Object.keys(canonical as Record<string, string>);
        const allMatch = keys.every(
          (k) =>
            (userAns as Record<string, string>)[k] ===
            (canonical as Record<string, string>)[k]
        );
        isCorrect = allMatch;
      }
      if (isCorrect) earnedPoints += 1;
    } else if (userAns !== undefined) {
      const submittedHash = hashAnswerKey(userAns);
      isCorrect = submittedHash === String(r.correct_answer_hash);
      if (isCorrect) earnedPoints += 1;
    }

    if (!isCorrect) {
      wrongTopics.push(topicTag);
    }

    details.push({
      questionId: qId,
      topicTag,
      isCorrect,
      explanation_kz: expObj.kz || "",
      explanation_ru: expObj.ru || ""
    });
  }

  const totalQuestions = Math.max(1, rows.length);
  const percentScore = Math.round((earnedPoints / totalQuestions) * 100);
  const xpEarned = Math.max(15, Math.round((percentScore / 100) * Number(quiz.xp_reward || 80)));

  const subId = `sub-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO submissions (id, user_id, quiz_id, score, max_score, answers_json, paste_detected, paste_count, ai_feedback, teacher_feedback, teacher_grade, created_at)
     VALUES (?, ?, ?, ?, 100, ?, ?, ?, ?, NULL, NULL, ?)`
  ).run(
    subId,
    userId,
    quizId,
    percentScore,
    JSON.stringify({
      rawAnswers: answers,
      essayText: essayTextSaved || undefined,
      wrongTopics
    }),
    pasteCount > 0 ? 1 : 0,
    pasteCount,
    aiEssayFeedback,
    now
  );

  // Обновление прогресса урока и XP ученика
  db.prepare(
    `INSERT INTO progress (id, user_id, lesson_id, status, percent, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET
       status = excluded.status,
       percent = MAX(progress.percent, excluded.percent),
       updated_at = excluded.updated_at`
  ).run(
    `prog-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    quiz.lesson_id,
    percentScore >= 70 ? "completed" : "in_progress",
    percentScore,
    now
  );

  addUserXp(userId, xpEarned);

  if (quizId === "quiz-master-8types" && percentScore >= 60) {
    db.prepare(
      "INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, 'ach-polymath', ?)"
    ).run(userId, now);
  }

  return NextResponse.json({
    submissionId: subId,
    score: percentScore,
    xpEarned,
    pasteDetected: pasteCount > 0,
    pasteCount,
    aiEssayFeedback,
    wrongTopics,
    details
  });
}
