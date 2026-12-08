import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM qr_codes ORDER BY scans_count DESC, created_at DESC")
    .all() as Record<string, unknown>[];

  return NextResponse.json({
    qrCodes: rows.map((r) => ({
      id: r.id,
      code: r.code,
      label_kz: r.label_kz,
      label_ru: r.label_ru,
      entity_type: r.entity_type,
      target_url: r.target_url,
      scans_count: Number(r.scans_count),
      unique_visitors: Number(r.unique_visitors),
      scan_events: JSON.parse(String(r.scan_events_json || "[]")),
      created_at: r.created_at
    }))
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const creatorId = session?.userId || "user-teacher-demo";

  const body = await req.json();
  const { label_kz, label_ru, entity_type, target_url } = body as {
    label_kz: string;
    label_ru: string;
    entity_type: string;
    target_url: string;
  };

  if (typeof target_url !== "string" || !/^\/(?![\/\\])/.test(target_url) || /[\\\r\n]/.test(target_url)) {
    return NextResponse.json({ error: "A platform-relative target URL is required" }, { status: 400 });
  }

  const db = getDb();
  const id = `qr-${crypto.randomUUID().slice(0, 8)}`;
  const code = `AW${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO qr_codes (id, code, creator_id, label_kz, label_ru, entity_type, target_url, scans_count, unique_visitors, scan_events_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, '[]', ?)`
  ).run(
    id,
    code,
    creatorId,
    label_kz || "Әуезов әлемі объектісі",
    label_ru || "Объект платформы Әуезов әлемі",
    entity_type || "lesson",
    target_url,
    now
  );

  return NextResponse.json({
    ok: true,
    qr: {
      id,
      code,
      label_kz,
      label_ru,
      entity_type,
      target_url,
      scans_count: 0,
      unique_visitors: 0,
      scan_events: []
    }
  });
}
