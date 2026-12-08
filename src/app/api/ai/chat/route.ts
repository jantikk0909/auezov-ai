import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runAuezovAiRag } from "@/lib/ai/rag-engine";
import { getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { Locale, PedagogicalMode } from "@/types/platform";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      message,
      mode = "teacher",
      locale = "kz"
    } = body as {
      message: string;
      mode?: PedagogicalMode;
      locale?: Locale;
    };

    if (!message || !message.trim()) {
      return NextResponse.json({ error: "Empty query" }, { status: 400 });
    }

    const ragResult = await runAuezovAiRag({
      query: message.trim(),
      mode,
      locale
    });

    // Сохранение истории диалога в таблицу chat_history (ТЗ 7.2)
    const session = await getServerSession();
    const db = getDb();
    db.prepare(
      "INSERT INTO chat_history (id, user_id, mode, messages_json, updated_at) VALUES (?, ?, ?, ?, ?)"
    ).run(
      `chat-${crypto.randomUUID().slice(0, 8)}`,
      session?.userId || "user-student-demo",
      mode,
      JSON.stringify([
        { role: "user", text: message.trim() },
        {
          role: "assistant",
          text: ragResult.answer,
          citations: ragResult.citations
        }
      ]),
      new Date().toISOString()
    );

    return NextResponse.json(ragResult);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI error" },
      { status: 500 }
    );
  }
}
