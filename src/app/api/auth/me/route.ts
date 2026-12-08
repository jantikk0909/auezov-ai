import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.xp, u.level, r.code as role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?`
    )
    .get(session.userId) as
    | {
        id: string;
        email: string;
        full_name: string;
        xp: number;
        level: string;
        role: string;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({
    user: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      xp: row.xp,
      level: row.level
    }
  });
}
