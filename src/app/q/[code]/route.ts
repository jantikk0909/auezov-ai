import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { audienceQr } from "@/lib/qr/defense";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const db = getDb();

  const row = db
    .prepare("SELECT * FROM qr_codes WHERE UPPER(code) = UPPER(?)")
    .get(code) as Record<string, unknown> | undefined;

  if (!row) {
    return new NextResponse(null, {
      status: 307,
      headers: { Location: code.toUpperCase() === audienceQr.code ? audienceQr.target_url : "/", "Cache-Control": "no-store" }
    });
  }

  const events = JSON.parse(String(row.scan_events_json || "[]"));
  const ua = req.headers.get("user-agent")?.slice(0, 48) || "Mobile Browser";
  const timeStr = new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  });
  events.unshift({ at: timeStr, ua });

  const visitorCookie = `auezov_qr_${String(row.code)}`;
  const isNewVisitor = req.cookies.get(visitorCookie)?.value !== "1";
  db.prepare(
    `UPDATE qr_codes
     SET scans_count = scans_count + 1,
         unique_visitors = unique_visitors + ?,
         scan_events_json = ?
     WHERE id = ?`
  ).run(Number(isNewVisitor), JSON.stringify(events.slice(0, 25)), String(row.id));

  const target = String(row.target_url || "/");
  const location = /^\/(?![\/\\])/.test(target) && !/[\\\r\n]/.test(target) ? target : "/";
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: location, "Cache-Control": "no-store" }
  });
  if (isNewVisitor) response.cookies.set(visitorCookie, "1", { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  return response;
}
