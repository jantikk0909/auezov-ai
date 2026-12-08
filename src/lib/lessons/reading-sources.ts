export const abaiZholyText = "https://books.yandex.kz/books/abay-zholy-1-tom-z7IsWwcq/read-online";
export const kokserekText = "https://bilim-all.kz/article/7116";
export const korgansyzText = "https://adebiportal.kz/kz/news/view/muxtar-auezov-qorgansyzdyn-kuni__18848";
export const enlikText = "https://bilim-all.kz/article/22925";
export const karashText = "https://litart.kz/wp-content/uploads/auez50/auezov50_05.pdf#page=88";
export const kilyZamanText = "https://litart.kz/wp-content/uploads/auez50/auezov50_05.pdf#page=170";
export const karkaraHistory = "https://iie.kz/?p=2536";

interface LessonReading {
  url: string;
  library: string;
  title: string;
  grade: number;
  edition?: { kz: string; ru: string };
  historyUrl?: string;
  aliases: string[];
}

export const lessonReading: Record<string, LessonReading> = {
  "work-abai-zholy": { url: abaiZholyText, library: "/library/abai-zholy", title: "Қайтқанда", grade: 11, aliases: ["кайтканда", "возвращение абая"] },
  "work-kokserek": { url: kokserekText, library: "/library/kokserek", title: "Көксерек", grade: 7, aliases: ["коксерек", "серый лютый"] },
  "work-korgansyzdyn-kuni": { url: korgansyzText, library: "/library/korgansyzdyn-kuni", title: "Қорғансыздың күні", grade: 8, aliases: ["коргансыздын куни", "сиротская доля", "доля беззащитных"] },
  "work-enlik-kebek": {
    url: enlikText, library: "/library/enlik-kebek", title: "Еңлік-Кебек", grade: 9, aliases: ["енлик кебек", "энлик кебек"],
    edition: { kz: "Пьесаның 1943 жылғы нұсқасы", ru: "Редакция пьесы 1943 года" }
  },
  "work-karash-karash": {
    url: karashText, library: "/library/karash-karash", title: "Қараш-Қараш оқиғасы", grade: 10, aliases: ["караш караш", "выстрел на перевале"],
    edition: { kz: "Автор өңдеген екінші нұсқа · академиялық жинақ", ru: "Вторая авторская редакция · академическое собрание" }
  },
  "work-kily-zaman": {
    url: kilyZamanText, library: "/library/kily-zaman", title: "Қилы заман", grade: 11, aliases: ["килы заман", "лихая година"],
    edition: { kz: "Түпнұсқа · академиялық жинақ, 5-том", ru: "Авторский текст · академическое собрание, том 5" },
    historyUrl: karkaraHistory
  }
};
