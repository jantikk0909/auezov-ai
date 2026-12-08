"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AudioLines, BookOpen, ChevronDown, Compass, GraduationCap, Landmark,
  MapPinned, Play, Presentation, QrCode, Sparkles
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { TIMELINE_EVENTS } from "@/lib/i18n/dictionaries";

const features = [
  {
    href: "/museum", icon: Landmark, art: "museum",
    tag: ["ВИРТУАЛДЫ ЭКСПОЗИЦИЯ", "ВИРТУАЛЬНАЯ ЭКСПОЗИЦИЯ"],
    title: ["3D музей", "3D-музей"],
    description: ["Жазушының бес залын аралап, өмірбаяны мен әдеби мұрасын жәдігерлер арқылы таныңыз.", "Посетите пять залов и познакомьтесь с биографией писателя через экспонаты."]
  },
  {
    href: "/map", icon: MapPinned, art: "map",
    tag: ["ТАРИХИ МЕКЕНДЕР", "ИСТОРИЧЕСКИЕ МЕСТА"],
    title: ["Цифрлық карта", "Цифровая карта"],
    description: ["Семейден Жидебай мен Бөріліге дейінгі маршрутпен жүріп, тарихи мекендерді ашыңыз.", "Проследите маршрут от Семея до Жидебая и Борили и откройте исторические места."]
  },
  {
    href: "/lessons?stage=3", icon: AudioLines, art: "lesson",
    tag: ["АУДИО · БЕЙНЕ · ӘҢГІМЕ", "АУДИО · ВИДЕО · ИСТОРИЯ"],
    title: ["Мультимедиалық сабақ", "Мультимедийный урок"],
    description: ["Жас Абайдың ауылға қайтуы туралы анимацияны көріп, оқиғаларды ретімен орналастырыңыз.", "Посмотрите анимацию о возвращении юного Абая в аул и восстановите порядок событий."]
  }
];

const activities = [
  { href: "/lessons?quiz=quiz-jury-live", icon: GraduationCap, title: ["Тапсырмалар", "Задания"], description: ["Тест, сәйкестендіру және оқиға реті", "Тест, соответствия и порядок событий"] },
  { href: "/library", icon: BookOpen, title: ["Кітапхана", "Библиотека"], description: ["Шығармалар мен аудиооқылым", "Произведения и аудиочтение"] },
  { href: "/qr", icon: QrCode, title: ["QR-кодтар", "QR-коды"], description: ["Материалдарды телефоннан ашу", "Материалы на телефоне"] },
  { href: "/ai", icon: Sparkles, title: ["Әуезов AI", "Ауэзов AI"], description: ["Шығарма мен кейіпкерлерді талдау", "Разбор произведений и героев"] }
];

export default function HomePage() {
  const { locale, setDefenseModalOpen } = useApp();
  const lang = locale === "kz" ? 0 : 1;
  const [timelineIndex, setTimelineIndex] = useState(0);
  const event = TIMELINE_EVENTS[timelineIndex];

  return (
    <div className="editorial-home">
      <section className="literary-hero" aria-labelledby="home-title">
        <div className="site-container literary-hero-inner">
          <div className="literary-intro">
            <p className="site-eyebrow">
              <span className="eyebrow-rule" />
              {locale === "kz" ? "ЦИФРЛЫҚ ӘДЕБИ МУЗЕЙ" : "ЦИФРОВОЙ ЛИТЕРАТУРНЫЙ МУЗЕЙ"}
            </p>
            <h1 id="home-title">{locale === "kz" ? <>Әуезов<br />әлемі</> : <>Мир<br />Ауэзова</>}</h1>
            <p className="literary-lead">
              {locale === "kz"
                ? "Мұхтар Әуезовтің өмірі мен шығармаларын музей залы, дала жолы және кейіпкерлер тағдыры арқылы таныңыз."
                : "Познакомьтесь с жизнью и произведениями Мухтара Ауэзова через залы музея, степные дороги и судьбы героев."}
            </p>
            <div className="literary-actions">
              <Link href="/museum" className="site-button site-button-gold">
                <Compass size={19} /> {locale === "kz" ? "3D музейге кіру" : "Войти в 3D-музей"}
              </Link>
              <Link href="/lessons?stage=3" className="site-button site-button-outline">
                <Play size={17} /> {locale === "kz" ? "Сабақты ашу" : "Открыть урок"}
              </Link>
            </div>
          </div>
          <div className="portrait-credit">
            <span>МҰХТАР ӘУЕЗОВ</span>
            <span>1897–1961 · {locale === "kz" ? "Көркем иллюстрация" : "Художественная иллюстрация"}</span>
          </div>
          <a className="hero-scroll" href="#explore" aria-label={locale === "kz" ? "Бөлімдерге өту" : "К разделам"}>
            <ChevronDown size={20} />
          </a>
        </div>
      </section>

      <section id="explore" className="site-container editorial-section">
        <div className="editorial-heading">
          <div>
            <p className="site-eyebrow"><span className="eyebrow-rule" />{locale === "kz" ? "ЗЕРТТЕУ ЖӘНЕ ҮЙРЕНУ" : "ИЗУЧЕНИЕ И ПРАКТИКА"}</p>
            <h2>{locale === "kz" ? "Шығарма әлеміне еніңіз" : "Откройте мир произведений"}</h2>
          </div>
          <button className="site-button site-button-paper" type="button" onClick={() => setDefenseModalOpen(true)}>
            <Presentation size={18} /> {locale === "kz" ? "Қорғау сценарийі" : "Сценарий защиты"}
          </button>
        </div>

        <div className="editorial-features">
          {features.map(({ href, icon: Icon, art, tag, title, description }) => (
            <Link key={art} href={href} className="editorial-card">
              <div className={`editorial-card-art art-${art}`} aria-hidden="true">
                <span className="editorial-card-icon"><Icon size={21} strokeWidth={1.6} /></span>
              </div>
              <div className="editorial-card-content">
                <p className="editorial-card-tag">{tag[lang]}</p>
                <h3>{title[lang]}</h3>
                <p>{description[lang]}</p>
              </div>
            </Link>
          ))}
        </div>

        <nav className="editorial-activities" aria-label={locale === "kz" ? "Оқу құралдары" : "Учебные материалы"}>
          {activities.map(({ href, icon: Icon, title, description }) => (
            <Link key={href} href={href}>
              <Icon size={21} strokeWidth={1.7} />
              <span><strong>{title[lang]}</strong><small>{description[lang]}</small></span>
            </Link>
          ))}
        </nav>
      </section>

      <section className="site-container editorial-section" id="timeline">
        <div className="editorial-heading">
          <h2>{locale === "kz" ? "Өмірі мен шығармашылығы" : "Жизнь и творчество"}</h2>
        </div>
        <div className="editorial-timeline">
          <div role="group" aria-label={locale === "kz" ? "Хронология жылдары" : "Годы хронологии"}>
            {TIMELINE_EVENTS.map((item, index) => (
              <button key={item.year} type="button" onClick={() => setTimelineIndex(index)} aria-pressed={index === timelineIndex}>{item.year}</button>
            ))}
          </div>
          <article aria-live="polite">
            <p className="site-eyebrow">{locale === "kz" ? event.place_kz : event.place_ru}</p>
            <h3>{locale === "kz" ? event.title_kz : event.title_ru}</h3>
            <p>{locale === "kz" ? event.desc_kz : event.desc_ru}</p>
            <a href="https://abaiacademy.kz/kz/avtory/mhtar-uezov" target="_blank" rel="noreferrer">{locale === "kz" ? "Дереккөз · Абай академиясы" : "Источник · Академия Абая"}</a>
          </article>
        </div>
      </section>

      <section className="editorial-story">
        <div className="site-container editorial-story-inner">
          <div className="editorial-story-image" role="img" aria-label={locale === "kz" ? "Жас Абайдың ауылға қайтуы, көркем иллюстрация" : "Возвращение юного Абая, иллюстрация"} />
          <div className="editorial-story-copy">
            <p className="site-eyebrow"><span className="eyebrow-rule" />{locale === "kz" ? "АБАЙ ЖОЛЫ · БІРІНШІ КІТАП" : "ПУТЬ АБАЯ · ПЕРВАЯ КНИГА"}</p>
            <h2>{locale === "kz" ? "Абайдың ауылына саяхат" : "Путешествие в аул Абая"}</h2>
            <p>{locale === "kz" ? "Жидебайдың 3D көрінісінде киіз үйді зерттеп, Абай, Зере және Құнанбаймен көркем диалогтарға қатысыңыз." : "Осмотрите юрту в 3D-реконструкции Жидебая и пройдите художественные диалоги с Абаем, Зере и Кунанбаем."}</p>
            <Link href="/world" className="site-button site-button-outline"><Compass size={19} />{locale === "kz" ? "3D саяхатты бастау" : "Начать 3D-путешествие"}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
