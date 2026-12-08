import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { addUserXp, getDb } from "@/lib/db";

export async function POST() {
  const session = await getServerSession();
  const userId = session?.userId || "user-student-demo";
  const db = getDb();
  const now = new Date().toISOString();

  addUserXp(userId, 100);
  db.prepare(
    "INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, 'ach-zhidebai', ?)"
  ).run(userId, now);

  return NextResponse.json({ ok: true, xpReward: 100, badge: "ZHIDEBAI_EXPLORER" });
}
