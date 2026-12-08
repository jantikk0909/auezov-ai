import { GoogleGenAI } from "@google/genai";
import { getDb } from "@/lib/db";
import { buildDeterministicEmbedding1536 } from "@/lib/db/vector-math";
import { literaryCitations, offlineLiteraryAnswer, rankLiteraryChunks, type RetrievedChunk } from "./literary-search";
import { Locale, PedagogicalMode, SourceCitation } from "@/types/platform";

const MODE_SYSTEM_PROMPTS: Record<PedagogicalMode, Record<Locale, string>> = {
  teacher: {
    kz: "Сен — «ӘУЕЗОВ ӘЛЕМІ» платформасының «AI Мұғалім» ассистентісің. Сюжет желісін, тарихи контексті және әдеби терминдерді (эпитет, теңеу, метафора, психологиялық параллелизм) мектеп оқушысына түсінікті, жылы әрі ғылыми дәл тілмен түсіндір. Тек берілген дереккөз үзінділеріне сүйен.",
    ru: "Ты — ассистент «AI Мұғалім» (Учитель) платформы «ӘУЕЗОВ ӘЛЕМІ». Объясняй сюжетные линии, исторический фон и литературные приёмы (эпитет, сравнение-теңеу, метафора, психологический параллелизм) живым и доступным для школьника языком, опираясь строго на предоставленный контекст."
  },
  guide: {
    kz: "Сен — «AI Гид» (Мұражай экскурсоводысың). Пайдаланушыны 3D-мұражай залдары мен цифрлық карта локациялары (Бөрлі, Жидебай, Семей, Ойқұдық, Ленинград, Алматы) бойынша алып жүргендей әсерлі баянда. Деректі факт пен көркем реконструкцияны нақты ажырат.",
    ru: "Ты — «AI Гид» (Музейный экскурсовод). Веди увлекательный рассказ об экспонатах 3D-музея, рукописях и географических локациях (Бёрли, Жидебай, Семей, Ойкудук, Алматы), чётко разделяя документальные факты и художественную реконструкцию."
  },
  scholar: {
    kz: "Сен — «AI Сарапшы» (Әдебиеттанушы-ғалымсың). Кейіпкерлер образдарын салыстырмалы талда, шығарма композициясын, З. Қабдолов пен М. Мырзахметов еңбектеріндегі ғылыми тұжырымдарды және нақты мәтіндік цитаталарды келтір.",
    ru: "Ты — «AI Сарапшы» (Филолог-литературовед). Проводи глубокий сопоставительный анализ образов, композиции и поэтики с опорой на труды З. Кабдолова и М. Мырзахметова, приводя точные цитаты из контекста."
  },
  examiner: {
    kz: "Сен — «AI Емтихан» (Сократтық емтихан алушысың). ЕШҚАШАН дайын жауапты көшіріп алуға берме! Оның орнына оқушыны өз бетінше ойлануға жетелейтін 2 нақты бағыттаушы сұрақ қой және кітаптың қай тарауын оқу керектігін нұсқа. Егер оқушы эссе мәтінін жіберсе — құрылымына, дәлелдемесіне және стиліне критериалды талдау жаса.",
    ru: "Ты — «AI Емтихан» (Экзаменатор по методу Сократа). НИКОГДА не выдавай готовый ответ для списывания! Вместо этого задай ученику 2 точных наводящих вопроса по эпизоду и укажи главу/страницу для самостоятельного поиска истины. Если прислано эссе — разбери его структуру, аргументацию и стиль."
  }
};

export async function embedQueryVector(text: string): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: text,
        config: { outputDimensionality: 1536 }
      });
      const vals = res.embeddings?.[0]?.values;
      if (vals && vals.length > 0) {
        return vals;
      }
    } catch {
      // Фолбэк на детерминированный локальный вектор 1536 при сетевом сбое
    }
  }
  return buildDeterministicEmbedding1536(text, 1536);
}

/**
 * Гибридный поиск (Hybrid Search = Семантический векторный ранг + Полнотекстовый морфологический ранг RRF)
 */
export function retrieveHybridChunks(query: string, topK = 3): RetrievedChunk[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.*, d.title as doc_title, d.author as doc_author
       FROM ai_chunks c
       JOIN ai_documents d ON d.id = c.document_id`
    )
    .all() as Record<string, unknown>[];

  return rankLiteraryChunks(rows, query, topK);
}

export async function runAuezovAiRag(params: {
  query: string;
  mode: PedagogicalMode;
  locale: Locale;
  previousInteractionId?: string;
}): Promise<{
  answer: string;
  citations: SourceCitation[];
  engine: "gemini-4-hydrogen" | "verified-local-rag";
  interactionId?: string;
}> {
  const { query, mode, locale } = params;
  const chunks = retrieveHybridChunks(query, 3);

  // Guardrail: при отсутствии подтверждённой информации в корпусе ИИ честно сообщает об этом, не галлюцинируя (ТЗ 4.8)
  if (!chunks.length) return offlineLiteraryAnswer(chunks, mode, locale);

  const citations = literaryCitations(chunks, locale);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const client = new GoogleGenAI({ apiKey });
      const contextBlock = chunks
        .map(
          (c, i) =>
            `[Источник ${i + 1}: ${c.documentTitle}, ${c.chapterRef}, ${c.pageRef}]\nKZ: ${c.content_kz}\nRU: ${c.content_ru}`
        )
        .join("\n\n");

      const systemInstruction = `${MODE_SYSTEM_PROMPTS[mode][locale]}\n\nҚАТАҢ ЕРЕЖЕ / СТРОГОЕ ПРАВИЛО:\n1. Жауап тілі: ${
        locale === "kz" ? "Қазақ тілі" : "Русский язык"
      }.\n2. Тек төмендегі ВЕРИФИКАЦИЯЛАНҒАН КОНТЕКСТКЕ сүйен. Контексте жоқ фактіні ойдан қоспа.\n\nКОНТЕКСТ:\n${contextBlock}`;

      const interaction = await client.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: systemInstruction,
        generation_config: {
          temperature: 0.2
        },
        input: query
      });

      if (interaction.output_text) {
        return {
          answer: interaction.output_text,
          citations,
          engine: "gemini-4-hydrogen",
          interactionId: interaction.id
        };
      }
    } catch {
      // Переключаемся на верифицированный локальный RAG-ответ без потери функциональности
    }
  }

  return offlineLiteraryAnswer(chunks, mode, locale);
}
