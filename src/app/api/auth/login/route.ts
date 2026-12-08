import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  DEMO_ACCOUNT_IDS,
  SEEDED_ACCOUNT_IDS,
  SESSION_COOKIE,
  hashPassword,
  signSessionToken,
  verifyPassword
} from "@/lib/auth/session";
import { UserRole } from "@/types/platform";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mode, email, password, fullName, roleCode, inviteCode, demoRole } = body as {
      mode?: "login" | "register" | "demo";
      email?: string;
      password?: string;
      fullName?: string;
      roleCode?: UserRole;
      inviteCode?: string;
      demoRole?: UserRole;
    };

    const db = getDb();

    const targetEmail = email?.trim().toLowerCase();
    const demoAccountId = mode === "demo" && typeof demoRole === "string" && Object.hasOwn(DEMO_ACCOUNT_IDS, demoRole)
      ? DEMO_ACCOUNT_IDS[demoRole]
      : undefined;

    if (mode === "demo" && !demoAccountId) {
      return NextResponse.json({ error: "Демо рөлді таңдаңыз / Выберите демо-роль" }, { status: 400 });
    }

    if (mode === "register") {
      if (!targetEmail || !password || !fullName) {
        return NextResponse.json(
          { error: "Барлық өрістерді толтырыңыз / Заполните все поля" },
          { status: 400 }
        );
      }
      const existing = db
        .prepare("SELECT id FROM users WHERE email = ?")
        .get(targetEmail);
      if (existing) {
        return NextResponse.json(
          { error: "Бұл email тіркелген / Email уже зарегистрирован" },
          { status: 409 }
        );
      }

      const selectedRole: UserRole =
        roleCode === "teacher" ? "teacher" : "student";
      const roleRow = db
        .prepare("SELECT id FROM roles WHERE code = ?")
        .get(selectedRole) as { id: number };

      let groupId: string | null = "group-11a";
      if (inviteCode) {
        const grp = db
          .prepare("SELECT id FROM groups WHERE UPPER(invite_code) = UPPER(?)")
          .get(inviteCode.trim()) as { id: string } | undefined;
        if (grp) groupId = grp.id;
      }

      const newId = `user-${crypto.randomUUID().slice(0, 8)}`;
      const isVerified = selectedRole === "teacher" ? 0 : 1;

      db.prepare(
        `INSERT INTO users (id, email, password_hash, full_name, role_id, xp, level, is_verified, group_id, bookmarks_json, created_at)
         VALUES (?, ?, ?, ?, ?, 25, 'Жас оқырман', ?, ?, '[]', ?)`
      ).run(
        newId,
        targetEmail,
        hashPassword(password),
        fullName.trim(),
        roleRow.id,
        isVerified,
        groupId,
        new Date().toISOString()
      );

      const token = await signSessionToken({
        userId: newId,
        email: targetEmail,
        fullName: fullName.trim(),
        role: selectedRole
      });

      const res = NextResponse.json({
        ok: true,
        role: selectedRole
      });
      res.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7
      });
      return res;
    }

    const accountIdentifier = demoAccountId ?? targetEmail;
    if (!accountIdentifier) {
      return NextResponse.json({ error: "Email көрсетілмеген" }, { status: 400 });
    }

    const userRow = db
      .prepare(
        `SELECT u.id, u.email, u.password_hash, u.full_name, r.code as role
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE ${demoAccountId ? "u.id" : "u.email"} = ?`
      )
      .get(accountIdentifier) as
      | {
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          role: UserRole;
        }
      | undefined;

    if (!userRow) {
      return NextResponse.json(
        { error: "Пайдаланушы табылмады / Пользователь не найден" },
        { status: 401 }
      );
    }

    if (!demoAccountId) {
      if (SEEDED_ACCOUNT_IDS.has(userRow.id) || !password || !verifyPassword(password, userRow.password_hash)) {
        return NextResponse.json(
          { error: "Құпиясөз қате / Неверный пароль" },
          { status: 401 }
        );
      }
    }

    const token = await signSessionToken({
      userId: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
      role: userRow.role
    });

    const res = NextResponse.json({
      ok: true,
      role: userRow.role,
      fullName: userRow.full_name
    });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth error" },
      { status: 500 }
    );
  }
}
