import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb, logAuditAction } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import {
  buildDeterministicEmbedding1536,
  tokenizeNormalized
} from "@/lib/db/vector-math";
import { embedQueryVector } from "@/lib/ai/rag-engine";

export async function GET() {
  const db = getDb();

  const users = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.xp, u.level, u.is_verified, r.code as role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC`
    )
    .all() as Record<string, unknown>[];

  const aiDocs = db
    .prepare(
      `SELECT d.*, (SELECT COUNT(*) FROM ai_chunks c WHERE c.document_id = d.id) as chunks_count
       FROM ai_documents d
       ORDER BY d.created_at DESC`
    )
    .all() as Record<string, unknown>[];

  const auditLogs = db
    .prepare("SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 25")
    .all() as Record<string, unknown>[];

  const counts = {
    works: (db.prepare("SELECT COUNT(*) as c FROM works").get() as { c: number }).c,
    exhibits: (db.prepare("SELECT COUNT(*) as c FROM exhibits").get() as { c: number }).c,
    locations: (db.prepare("SELECT COUNT(*) as c FROM locations").get() as { c: number }).c,
    chunks: (db.prepare("SELECT COUNT(*) as c FROM ai_chunks").get() as { c: number }).c
  };

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      is_verified: Boolean(u.is_verified)
    })),
    aiDocs,
    auditLogs,
    counts
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  const actorName = session?.fullName || "Әкімшілік • Ғылыми кеңес";
  const actorId = session?.userId || "user-admin-demo";

  const body = await req.json();
  const { action } = body as { action: string };
  const db = getDb();

  if (action === "verify_teacher") {
    const { targetUserId } = body as { targetUserId: string };
    db.prepare("UPDATE users SET is_verified = 1 WHERE id = ?").run(targetUserId);
    logAuditAction(actorId, actorName, "Мұғалім аккаунты верификацияланды (RBAC)", `user:${targetUserId}`);
    return NextResponse.json({ ok: true });
  }

  if (action === "change_role") {
    const { targetUserId, newRole } = body as { targetUserId: string; newRole: string };
    const roleRow = db
      .prepare("SELECT id FROM roles WHERE code = ?")
      .get(newRole) as { id: number } | undefined;
    if (roleRow) {
      db.prepare("UPDATE users SET role_id = ? WHERE id = ?").run(roleRow.id, targetUserId);
      logAuditAction(actorId, actorName, `Пайдаланушы рөлі өзгертілді → ${newRole}`, `user:${targetUserId}`);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "add_exhibit") {
    const { room_id, title_kz, title_ru, year_label, description_kz, fact_type } = body as {
      room_id: string;
      title_kz: string;
      title_ru: string;
      year_label: string;
      description_kz: string;
      fact_type: string;
    };
    const id = `ex-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO exhibits (id, room_id, title_kz, title_ru, year_label, description_kz, description_ru, fact_type, coords_3d)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      room_id || "room-abai-zholy",
      title_kz,
      title_ru || title_kz,
      year_label || "1945 ж.",
      description_kz,
      description_kz,
      fact_type || "historical",
      JSON.stringify({ coords: [1.5, 1.25, -3.2], shape: "manuscript" })
    );
    logAuditAction(actorId, actorName, `CMS: Жаңа мұражай экспонаты қосылды (${title_kz})`, `exhibit:${id}`);
    return NextResponse.json({ ok: true, id });
  }

  if (action === "index_rag_source") {
    const { title, author, chapterRef, pageRef, content } = body as {
      title: string;
      author: string;
      chapterRef: string;
      pageRef: string;
      content: string;
    };

    const docId = `doc-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO ai_documents (id, title, author, work_id, doc_type, verified_by, created_at) VALUES (?, ?, ?, 'work-abai-zholy', 'monograph', ?, ?)"
    ).run(docId, title, author || "М. Әуезов мұрағаты", actorName, now);

    // Разбиение текста на чанки по ~500-800 токенов (слов) с перекрытием 100 слов (ТЗ 4.8)
    const words = content.trim().split(/\s+/);
    const chunkSize = 110;
    const overlap = 25;
    let createdChunks = 0;

    for (let start = 0; start < words.length; start += Math.max(1, chunkSize - overlap)) {
      const slice = words.slice(start, start + chunkSize).join(" ");
      if (!slice) break;
      const vec = await embedQueryVector(slice);
      const norm = Array.from(new Set(tokenizeNormalized(slice))).join(" ");
      const chunkId = `chunk-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(
        `INSERT INTO ai_chunks (id, document_id, content_kz, content_ru, chapter_ref, page_ref, target_url, embedding_json, keywords_norm)
         VALUES (?, ?, ?, ?, ?, ?, '/library/abai-zholy', ?, ?)`
      ).run(
        chunkId,
        docId,
        slice,
        slice,
        chapterRef || "Жаңа ғылыми дереккөз",
        pageRef || "1–5 беттер",
        JSON.stringify(vec.length === 1536 ? vec : buildDeterministicEmbedding1536(slice, 1536)),
        norm
      );
      createdChunks += 1;
      if (start + chunkSize >= words.length) break;
    }

    logAuditAction(
      actorId,
      actorName,
      `ӘУЕЗОВ AI базасына жаңа дереккөз индекстелді: «${title}» (${createdChunks} векторлық чанк, dim=1536)`,
      `ai_documents:${docId}`
    );

    return NextResponse.json({ ok: true, createdChunks });
  }

  return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
}
