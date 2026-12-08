import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();

  const quiz = db
    .prepare("SELECT * FROM quizzes WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  const rows = db
    .prepare("SELECT id, quiz_id, question_type, topic_tag, payload_json FROM questions WHERE quiz_id = ?")
    .all(id) as Record<string, unknown>[];

  // Анти-чит (ТЗ 4.6): перемешивание порядка вопросов и вариантов ответов на сервере, ключи ответов НЕ передаются клиенту
  const sanitizedQuestions = shuffleArray(rows).map((r) => {
    const payload = JSON.parse(String(r.payload_json || "{}"));
    if (Array.isArray(payload.options)) {
      payload.options = shuffleArray(payload.options);
    }
    if (Array.isArray(payload.wordBank)) {
      payload.wordBank = shuffleArray(payload.wordBank);
    }
    if (Array.isArray(payload.rightItems)) {
      payload.rightItems = shuffleArray(payload.rightItems);
    }
    if (Array.isArray(payload.events)) {
      payload.events = shuffleArray(payload.events);
    }
    if (Array.isArray(payload.items)) {
      payload.items = shuffleArray(payload.items);
    }

    return {
      id: r.id,
      question_type: r.question_type,
      topic_tag: r.topic_tag,
      payload
    };
  });

  return NextResponse.json({
    quiz,
    attemptSeed: Date.now(),
    questions: sanitizedQuestions
  });
}
