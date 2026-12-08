import { publicPath } from "@/lib/browser/visitor";
import type { MapRouteEntity } from "@/types/platform";

const chapterSource = "https://library.beyneu.kz/uploads/files/books/pdf/5531a5834816222280f20d1ef9e95f69/d72d187df41e10ea7d9fcdc7f5909205/384b4f949d045538.pdf#page=2";
const arrivalSource = "https://uba.edu.kz/storage/app/media/11%2011%2011%2011%20%20KZ%20%20KZ%20%20KZ.pdf#page=170";

interface StoryStop {
  point: [number, number];
  title: { kz: string; ru: string };
  description: { kz: string; ru: string };
  source: string;
  image?: string;
  approximate?: boolean;
}

// Apart from Semey, these anchors lay out the chapter in reading order across the region.
export const homecomingStops: StoryStop[] = [
  {
    point: [50.411, 80.227],
    title: { kz: "Семей", ru: "Семей" },
    description: {
      kz: "Абай қаладағы оқуынан ауылына қайтады. Оны Байтас пен жорға Жұмабай ертіп келеді.",
      ru: "Абай возвращается с учёбы в аул. В дороге его сопровождают Байтас и Жумабай."
    },
    source: chapterSource
  },
  {
    point: [50.03, 79.81],
    title: { kz: "Қорық", ru: "Корык" },
    description: {
      kz: "Үш күндік жолдың соңғы күні Абай күн шыққанда атқа қонуды қалайды. Ол ауылына жетуге асығады.",
      ru: "В последний день трёхдневного пути Абай хочет выехать на рассвете. Он торопится домой."
    },
    source: chapterSource,
    image: publicPath("/images/qaitqanda.webp"),
    approximate: true
  },
  {
    point: [49.60, 79.58],
    title: { kz: "Есембай жырасы", ru: "Овраг Есембая" },
    description: {
      kz: "Жолаушылар жыраға жақындағанда Байтас Абайға ұзап кетпеуді ескертеді. Абай Жұмабайды қарақшы болып қалжыңдап қорқытады.",
      ru: "У оврага Байтас просит Абая держаться рядом. Абай разыгрывает Жумабая, притворившись разбойником."
    },
    source: chapterSource,
    approximate: true
  },
  {
    point: [49.14, 79.26],
    title: { kz: "Көлқайнардағы ауыл", ru: "Аул у Колькайнара" },
    description: {
      kz: "Абай Құнанбай ауылына жетеді. Ұлжан әкесіне алдымен сәлем беруді айтады. Содан соң Абай Зере әжесінің құшағына енеді.",
      ru: "Абай добирается до аула Кунанбая. Улжан просит его сначала поприветствовать отца. Затем Абай обнимает бабушку Зере."
    },
    source: arrivalSource,
    image: publicPath("/images/qaitqanda-arrival.webp"),
    approximate: true
  }
];

export const homecomingRoute: MapRouteEntity = {
  id: "route-abai-homecoming",
  title_kz: "«Қайтқанда». Абайдың ауылға оралуы",
  title_ru: "«Қайтқанда». Возвращение Абая в аул",
  period: "«Абай жолы» · I",
  route_type: "literary",
  work_id: "work-abai-zholy",
  coordinates: homecomingStops.map((stop) => stop.point),
  waypoints_kz: homecomingStops.map((stop) => stop.title.kz),
  waypoints_ru: homecomingStops.map((stop) => stop.title.ru)
};
