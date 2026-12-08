import { SEED_LESSONS } from "@db/seed/lessons-and-quizzes";
import { renderHandout } from "@/lib/lessons/handout";

export const dynamic = "force-static";

export function generateStaticParams() {
  return SEED_LESSONS.flatMap(({ slug }) =>
    ["kz", "ru"].map((locale) => ({ filename: `${slug}-${locale}-worksheet.html` }))
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const match = /^([a-z-]+)-(kz|ru)-worksheet\.html$/.exec(filename);
  const html = match ? renderHandout(match[1], match[2] === "ru" ? "ru" : "kz") : null;
  return new Response(html, {
    status: html ? 200 : 404,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}
