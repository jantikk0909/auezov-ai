import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { Locale } from "@/types/platform";
import { SEED_LESSONS } from "@db/seed/lessons-and-quizzes";
import { lessonReading } from "@/lib/lessons/reading-sources";

function normalizeTopic(topic: string): string {
  return topic.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    topic = "«Абай жолы»: «Қайтқанда»",
    grade = 11,
    locale = "kz"
  } = body as {
    topic?: string;
    grade?: number;
    locale?: Locale;
  };

  const kz = locale === "kz";
  const topicKey = normalizeTopic(String(topic));
  const lesson = SEED_LESSONS.find((item) => {
    const reading = lessonReading[item.work_id];
    return item.grade === Number(grade) && reading &&
      [reading.title, ...reading.aliases].some((alias) => topicKey.includes(normalizeTopic(alias)));
  });
  if (lesson) {
    const heading = kz
      ? `САБАҚ ЖОСПАРЫ\nҚазақ әдебиеті · ${lesson.grade}-сынып · ${lesson.duration_min} минут\n${lesson.title_kz}`
      : `ПЛАН УРОКА\nКазахская литература · ${lesson.grade} класс · ${lesson.duration_min} минут\n${lesson.title_ru}`;
    const stages = lesson.stages.map((stage) =>
      `${kz ? stage.title_kz : stage.title_ru} (${stage.minutes} мин)\n${kz ? stage.body_kz : stage.body_ru}`
    );
    const reading = lessonReading[lesson.work_id];
    const source = `${kz ? "Түпнұсқа мәтін" : "Оригинал на казахском"}\n${reading.url}`;
    const history = reading.historyUrl && `${kz ? "Тарихи дереккөз" : "Исторический источник"}\n${reading.historyUrl}`;
    return NextResponse.json({ kmzh: [heading, ...stages, source, history].filter(Boolean).join("\n\n") });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const client = new GoogleGenAI({ apiKey });
      const prompt =
        locale === "kz"
          ? `${grade}-сынып қазақ әдебиеті пәніне арналған сабақ жоспарының жобасын құрастыр. Тақырып: ${topic}. Оқу бағдарламасының кодтарын, үзінділерді және дереккөздерді ойдан қоспа. Нақты мәтін жоқ болса, оқушы дербес тексере алатын тапсырмалар бер.`
          : `Подготовь черновик урока казахской литературы для ${grade} класса по теме «${topic}». Используй задания с опорой на текст. Приводи только проверяемые цитаты, коды учебных целей и источники.`;

      const interaction = await client.interactions.create({
        model: "gemini-4-hydrogen",
        generation_config: { temperature: 0.25 },
        input: prompt
      });
      if (interaction.output_text) {
        return NextResponse.json({ kmzh: interaction.output_text });
      }
    } catch {
      // Use the editable lesson template if the generator is unavailable.
    }
  }

  const kmzhText =
    locale === "kz"
      ? `САБАҚ ЖОСПАРЫНЫҢ ҮЛГІСІ
Қазақ әдебиеті · ${grade}-сынып · 45 минут
Тақырып — ${topic}
Мақсат — оқылған үзінді бойынша пікір айтып, оны мәтіндегі екі детальмен дәлелдеу.

1. Кіріспе (5 мин). Тақырып бойынша бастапқы сұрақ қойыңыз.
2. Оқылым (10 мин). Таңдалған үзіндіні оқытып, негізгі оқиғаны анықтаңыз.
3. Талдау (15 мин). Жұптар мәтіннен екі деталь тауып, олардың мағынасын талқылайды.
4. Жазбаша жауап (10 мин). Әр оқушы өз пікірін екі детальмен негіздейді.
5. Кері байланыс (5 мин). Пікірдің түсініктілігін және әр детальдың түсіндірілгенін тексеріңіз.`
      : `ШАБЛОН УРОКА
Казахская литература · ${grade} класс · 45 минут
Тема — ${topic}
Цель — сформулировать вывод по прочитанному отрывку и подтвердить его двумя деталями из текста.

1. Вступление (5 мин). Задайте классу вопрос по теме.
2. Чтение (10 мин). Прочитайте выбранный отрывок и определите главное событие.
3. Анализ (15 мин). В парах найдите две детали в тексте и обсудите их значение.
4. Письменный ответ (10 мин). Каждый ученик формулирует вывод и обосновывает его двумя деталями.
5. Обратная связь (5 мин). Проверьте, ясен ли вывод и объяснена ли каждая деталь.`;

  return NextResponse.json({ kmzh: kmzhText });
}
