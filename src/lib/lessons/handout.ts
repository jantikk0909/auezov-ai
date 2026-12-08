import type { Locale } from "@/types/platform";
import { SEED_LESSONS } from "@db/seed/lessons-and-quizzes";
import { SEED_WORKS } from "@db/seed/works";
import { lessonReading } from "@/lib/lessons/reading-sources";

function escapeHtml(value: string): string {
  const replacements: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (character) => replacements[character]);
}

export function renderHandout(slug: string, locale: Locale): string | null {
  const lesson = SEED_LESSONS.find((item) => item.slug === slug);
  const work = lesson && SEED_WORKS.find((item) => item.id === lesson.work_id);
  if (!lesson || !work) return null;

  const source = lessonReading[work.id];
  const kz = locale === "kz";
  const title = kz ? lesson.title_kz : lesson.title_ru;
  const pages = work.chapters.filter((page) => work.id !== "work-abai-zholy" || page.pageNumber <= 3);
  const getStageText = (code: "climax" | "final_test" | "feedback") => {
    const stage = lesson.stages.find((item) => item.code === code);
    return stage ? escapeHtml(kz ? stage.body_kz : stage.body_ru) : "";
  };

  const history = source.historyUrl ? `<section>
    <h2>${kz ? "Тарихи анықтама" : "Историческая справка"}</h2>
    <p>${kz
      ? "1916 жылғы маусым жарлығы тыл жұмысына адам алуды көздеді. Қарқара жәрмеңкесі Жетісудағы наразылық ошақтарының бірі болды. Дереккөз — Р. Оразовтың «Қарқара жәрмеңкесі» мақаласы."
      : "Июньский указ 1916 года предусматривал набор людей на тыловые работы. Каркаринская ярмарка стала одним из очагов протеста в Семиречье. Источник — статья Р. Оразова о Каркаринской ярмарке."}</p>
  </section>` : "";
  const reading = pages.map((page) => `<section class="episode">
    <h3>${escapeHtml(kz ? page.chapterTitle_kz : page.chapterTitle_ru)}</h3>
    <p>${escapeHtml(kz ? page.content_kz : page.content_ru)}</p>
  </section>`).join("");
  const glossary = work.glossary.map((item) => `<div><dt>${escapeHtml(item.term)}</dt>
    <dd>${escapeHtml(kz ? item.meaning_kz : item.meaning_ru)}</dd></div>`).join("");

  const handout = `<!doctype html>
<html lang="${kz ? "kk" : "ru"}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font: 16px/1.5 system-ui, sans-serif; color: #18211b; margin: 0; }
    main { max-width: 50rem; margin: 0 auto; padding: 1.5rem; }
    h1 { font-size: 1.7em; line-height: 1.2; margin: .4em 0; }
    h2 { font-size: 1.2em; margin: 1.3em 0 .3em; border-bottom: 1px solid #a0aaa3; }
    h3 { font-size: 1.05em; margin: .7em 0 .15em; }
    p { margin: .4em 0; } a { color: #184e38; }
    dl { margin: .4em 0; } dt { display: inline; font-weight: 700; }
    dd { display: inline; margin: 0 0 0 .6em; }
    .line { height: 1.45em; border-bottom: 1px solid #9ba79d; }
    .episode, li { break-inside: avoid; }
    @page { margin: 16mm; }
    @media print { main { max-width: none; padding: 0; } body { font-size: 11pt; } .screen-only { display: none; } }
  </style>
</head>
<body><main>
  <header>
    <p>${kz ? `Қазақ әдебиеті · ${lesson.grade}-сынып` : `Казахская литература · ${lesson.grade} класс`}</p>
    <h1>${escapeHtml(title)}</h1>
    <p>${kz ? "Аты-жөні _____________________________" : "Имя и фамилия _____________________________"}</p>
    <p class="screen-only">${kz ? "Басып шығару үшін Ctrl+P пернелерін басыңыз." : "Для печати нажмите Ctrl+P."}</p>
  </header>
  ${history}
  <h2>${kz ? "Оқу мазмұндамасы" : "Учебный пересказ"}</h2>
  ${reading}
  <h2>${kz ? "Сөздік" : "Словарь"}</h2>
  <dl>${glossary}</dl>
  <h2>${kz ? "Тапсырмалар" : "Задания"}</h2>
  <ol>
    <li><p>${kz ? "Мазмұндамадан үш негізгі оқиғаны таңдап, ретін жазыңыз." : "Выберите из пересказа три ключевых события и запишите их по порядку."}</p><div class="line"></div></li>
    <li><p>${getStageText("climax")}</p><div class="line"></div><div class="line"></div></li>
    <li><p>${getStageText("final_test")}</p>
      <div class="line"></div><div class="line"></div><div class="line"></div><div class="line"></div><div class="line"></div></li>
  </ol>
  <h2>${kz ? "Өзіңізді тексеріңіз" : "Проверьте себя"}</h2>
  <p>${getStageText("feedback")}</p>
  <h2>${kz ? "Қосымша оқу" : "Дополнительное чтение"}</h2>
  <p><a href="${escapeHtml(source.url)}">${escapeHtml(source.edition?.[locale] ?? (kz ? "Түпнұсқа мәтін" : "Авторский текст на казахском"))}</a></p>
  ${source.historyUrl ? `<p><a href="${escapeHtml(source.historyUrl)}">${kz ? "Қарқара туралы тарихи мақала" : "Историческая статья о Каркаре"}</a></p>` : ""}
</main></body></html>`;

  return handout;
}
