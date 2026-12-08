import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const userId = session?.userId || "user-student-demo";

  const body = await req.json();
  const { type, title, text, url } = body as {
    type: "quote" | "exhibit";
    title: string;
    text: string;
    url: string;
  };

  const db = getDb();
  const row = db
    .prepare("SELECT bookmarks_json FROM users WHERE id = ?")
    .get(userId) as { bookmarks_json: string } | undefined;

  const list = row ? JSON.parse(row.bookmarks_json || "[]") : [];
  const item = {
    id: `bm-${crypto.randomUUID().slice(0, 8)}`,
    type: type || "quote",
    title,
    text,
    url
  };
  list.unshift(item);

  db.prepare("UPDATE users SET bookmarks_json = ? WHERE id = ?").run(
    JSON.stringify(list.slice(0, 30)),
    userId
  );

  return NextResponse.json({ ok: true, bookmark: item });
}
