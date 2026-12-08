import {
  buildDeterministicEmbedding1536,
  cosineSimilarity,
  tokenizeNormalized
} from "@/lib/db/vector-math";
import type { Locale, PedagogicalMode, SourceCitation } from "@/types/platform";

export interface RetrievedChunk {
  id: string;
  documentTitle: string;
  author: string;
  content_kz: string;
  content_ru: string;
  chapterRef: string;
  pageRef: string;
  targetUrl: string;
  rrfScore: number;
  lexicalHits: number;
}

export function rankLiteraryChunks(rows: Record<string, unknown>[], query: string, topK: number): RetrievedChunk[] {
  const qTokens = tokenizeNormalized(query);
  const qVec = buildDeterministicEmbedding1536(query, 1536);

  const scored = rows.map((r) => {
    const emb: number[] = JSON.parse(String(r.embedding_json || "[]"));
    const vecSim = cosineSimilarity(qVec, emb);

    const kwNorm = String(r.keywords_norm || "");
    const fullLower = `${r.content_kz} ${r.content_ru} ${r.chapter_ref}`.toLowerCase();
    let lexHits = 0;
    for (const qt of qTokens) {
      if (qt.length < 2) continue;
      if (kwNorm.includes(qt) || fullLower.includes(qt)) {
        lexHits += 1;
      }
    }

    return {
      row: r,
      vecSim,
      lexHits
    };
  });

  // Сортируем отдельно по векторной близости и по полнотекстовому совпадению (RRF k=60)
  const byVec = [...scored].sort((a, b) => b.vecSim - a.vecSim);
  const byLex = [...scored].sort((a, b) => b.lexHits - a.lexHits);

  const rrfMap = new Map<string, { item: (typeof scored)[0]; rrf: number }>();
  byVec.forEach((entry, rank) => {
    const id = String(entry.row.id);
    rrfMap.set(id, { item: entry, rrf: 1 / (60 + rank + 1) });
  });
  byLex.forEach((entry, rank) => {
    const id = String(entry.row.id);
    const prev = rrfMap.get(id);
    const bonus = entry.lexHits > 0 ? 1.4 / (60 + rank + 1) : 0;
    if (prev) prev.rrf += bonus;
  });

  return Array.from(rrfMap.values())
    .filter((x) => x.item.lexHits > 0 || x.item.vecSim > 0.14)
    .sort((a, b) => b.rrf - a.rrf)
    .slice(0, topK)
    .map(({ item, rrf }) => ({
      id: String(item.row.id),
      documentTitle: String(item.row.doc_title),
      author: String(item.row.doc_author),
      content_kz: String(item.row.content_kz),
      content_ru: String(item.row.content_ru),
      chapterRef: String(item.row.chapter_ref),
      pageRef: String(item.row.page_ref),
      targetUrl: String(item.row.target_url),
      rrfScore: Number(rrf.toFixed(4)),
      lexicalHits: item.lexHits
    }));
}

function buildOfflineVerifiedResponse(
  mode: PedagogicalMode,
  locale: Locale,
  chunks: RetrievedChunk[]
): string {
  const primary = chunks[0];
  const secondary = chunks[1];
  const factText = locale === "kz" ? primary.content_kz : primary.content_ru;
  const extraText = secondary
    ? locale === "kz"
      ? secondary.content_kz
      : secondary.content_ru
    : "";

  if (mode === "examiner") {
    return locale === "kz"
      ? `Сократтық «AI Емтихан» режимі (дайын жауап берілмейді):\n\nСұрағыңыз «${primary.documentTitle}» (${primary.chapterRef}) бөлімімен тікелей байланысты. Өз бетіңізше дұрыс қорытындыға келу үшін мына 2 бағыттаушы сұраққа жауап беріп көріңіз:\n1. Осы эпизодтағы кейіпкердің ішкі толғанысына қандай нақты оқиға түрткі болды?\n2. Автор (${primary.author}) бұл көрініс арқылы ескі тәртіп пен адамгершілік арасындағы қандай қайшылықты ашады?\n\nКеңес: төмендегі сілтеме арқылы ${primary.pageRef} беттерін ашып, өз тұжырымыңызды жазыңыз — мен оны талдап беремін.`
      : `Режим Сократовского диалога «AI Емтихан» (без выдачи готового ответа):\n\nВаш вопрос опирается на раздел «${primary.chapterRef}» (${primary.documentTitle}). Чтобы вы сами пришли к глубокому выводу, подумайте над двумя наводящими вопросами:\n1. Какая конкретная деталь или поступок в этом эпизоде становится точкой нравственного выбора героя?\n2. Почему автор противопоставляет здесь голос совести и внешний закон среды?\n\nПодсказка: загляните на ${primary.pageRef} по кликабельной ссылке первоисточника ниже и сформулируйте свою гипотезу.`;
  }

  if (mode === "scholar") {
    return locale === "kz"
      ? `Филологиялық сараптама («AI Сарапшы»):\n\n${factText}${
          extraText ? `\n\nҒылыми-теориялық сабақтастық: ${extraText}` : ""
        }\n\nКөркемдік түйін: М. Әуезов бұл тұста психологиялық параллелизм мен кейіпкердің тілдік даралануын шебер қолдана отырып, жеке тағдырды тұтас дәуір шындығына көтереді.`
      : `Литературоведческий разбор («AI Сарапшы»):\n\n${factText}${
          extraText ? `\n\nНаучно-критический контекст: ${extraText}` : ""
        }\n\nХудожественный вывод: через приём психологического параллелизма и точную речевую деталь М. Ауэзов возводит частный эпизод до масштаба историко-философского обобщения.`;
  }

  if (mode === "guide") {
    return locale === "kz"
      ? `Виртуалды экскурсовод («AI Гид»):\n\nБіздің мұражай қоры мен экспедициялық карта деректеріне сүйенсек: ${factText}\n\nСаяхатты жалғастыру үшін төмендегі түпнұсқа сілтемесін немесе 3D-мұражайдың тиісті залын аша аласыз.`
      : `Экскурсионная справка («AI Гид»):\n\nСогласно верифицированным материалам музейной экспозиции и карты экспедиций: ${factText}\n\nВы можете перейти к связанному залу или странице текста по ссылке первоисточника ниже.`;
  }

  // Default: AI Мұғалім
  return locale === "kz"
    ? `Мұғалім түсіндірмесі («AI Мұғалім»):\n\n${factText}${
        extraText ? `\n\nҚосымша мәлімет: ${extraText}` : ""
      }`
    : `Объяснение учителя («AI Мұғалім»):\n\n${factText}${
        extraText ? `\n\nДополнительно: ${extraText}` : ""
      }`;
}

export function literaryCitations(chunks: RetrievedChunk[], locale: Locale) {
  return chunks.map((c) => ({
    chunkId: c.id,
    documentTitle: c.documentTitle,
    chapterRef: c.chapterRef,
    pageRef: c.pageRef,
    targetUrl: c.targetUrl,
    excerpt: (locale === "kz" ? c.content_kz : c.content_ru).slice(0, 150) + "..."
  }));
}

export function offlineLiteraryAnswer(chunks: RetrievedChunk[], mode: PedagogicalMode, locale: Locale): { answer: string; citations: SourceCitation[]; engine: "verified-local-rag" } {
  if (chunks.length === 0) {
    return {
      answer:
        locale === "kz"
          ? "Кешіріңіз, бұл сұрақ бойынша Мұхтар Әуезов шығармалары мен верификацияланған ғылыми қорда нақты дерек табылмады. Мен фактілерді ойдан шығармаймын. «Абай жолы», «Көксерек», жазушының өмірбаяны немесе әдеби терминдер туралы сұрақ қойып көріңіз."
          : "В верифицированной филологической базе «ӘУЕЗОВ ӘЛЕМІ» нет документально подтверждённых сведений по данному запросу. Следуя академическим правилам защиты от галлюцинаций, я не домысливаю факты. Пожалуйста, задайте вопрос по произведениям, биографии или поэтике Мухтара Ауэзова.",
      citations: [],
      engine: "verified-local-rag"
    };
  }

  return {
    answer: buildOfflineVerifiedResponse(mode, locale, chunks),
    citations: literaryCitations(chunks, locale),
    engine: "verified-local-rag"
  };
}
