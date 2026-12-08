import { SEED_CHARACTERS } from "../../../db/seed/characters";
import { SEED_LESSONS } from "../../../db/seed/lessons-and-quizzes";
import { SEED_LOCATIONS, SEED_ROUTES } from "../../../db/seed/locations";
import { SEED_EXHIBITS, SEED_MUSEUM_ROOMS } from "../../../db/seed/museum-and-world";
import { SEED_WORKS } from "../../../db/seed/works";
import { museumRoomDesign } from "@/lib/museum/room-design";

const visitorStages = {
  final_test: {
    title_kz: "7-кезең. Қорытынды тест",
    title_ru: "Этап 7. Итоговый тест",
    body_kz: "Тапсырмаларды орындаңыз. Жауаптар осы браузерде тексеріледі.",
    body_ru: "Выполните задания. Ответы проверяются в этом браузере."
  },
  feedback: {
    title_kz: "8-кезең. Қатемен жұмыс",
    title_ru: "Этап 8. Разбор ошибок",
    body_kz: "Тест нәтижесін қарап, қате жіберген тақырыптарды қайталаңыз.",
    body_ru: "Посмотрите результат теста и повторите темы, в которых были ошибки."
  }
};

export function visitorContent(url: string) {
  const { pathname, searchParams } = new URL(url, "https://local.invalid");
  switch (pathname) {
    case "/api/lessons":
      return Response.json({
        lessons: SEED_LESSONS.filter((lesson) => lesson.is_published).map((lesson) => ({
          ...lesson,
          stages: lesson.stages.map((stage) => {
            if (stage.code === "final_test" || stage.code === "feedback") return { ...stage, ...visitorStages[stage.code] };
            if (stage.code === "practice" && lesson.id === "lesson-abai-book1") return {
              ...stage,
              title_kz: "6-кезең. Практикалық тренажёр",
              title_ru: "Этап 6. Практический тренажёр"
            };
            return stage;
          })
        })),
        characters: SEED_CHARACTERS
      });
    case "/api/map":
      return Response.json({ locations: SEED_LOCATIONS, routes: SEED_ROUTES });
    case "/api/museum":
      return Response.json({
        rooms: SEED_MUSEUM_ROOMS.map((room) => ({
          ...room,
          has_full_3d: Boolean(museumRoomDesign(room.slug) || room.has_full_3d)
        })),
        exhibits: SEED_EXHIBITS
      });
    case "/api/works": {
      const slug = searchParams.get("slug");
      if (!slug) return Response.json({ works: [...SEED_WORKS].sort((a, b) => Number(b.is_full_mvp) - Number(a.is_full_mvp) || a.grade - b.grade) });
      const work = SEED_WORKS.find((item) => item.slug === slug);
      return work
        ? Response.json({ work, characters: SEED_CHARACTERS.filter((character) => character.work_id === work.id) })
        : Response.json({ error: "Work not found" }, { status: 404 });
    }
    default:
      return Response.json({ error: "Resource not found" }, { status: 404 });
  }
}
