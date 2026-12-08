import { NextRequest, NextResponse } from "next/server";
import { renderHandout } from "@/lib/lessons/handout";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = request.nextUrl.searchParams.get("lang") === "ru" ? "ru" : "kz";
  const html = renderHandout(slug, locale);
  if (!html) return new NextResponse(null, { status: 404 });

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-${locale}-worksheet.html"`
    }
  });
}
