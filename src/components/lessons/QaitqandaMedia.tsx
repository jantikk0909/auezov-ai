"use client";

import { publicPath } from "@/lib/browser/visitor";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Headphones, Play, RotateCcw } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import scenes from "@/lib/lessons/qaitqanda-scenes.json";
import { abaiZholyText } from "@/lib/lessons/reading-sources";

const excerptSource = "https://uba.edu.kz/storage/app/media/11%2011%2011%2011%20%20KZ%20%20KZ%20%20KZ.pdf#page=170";
const eventCards = [scenes[2], scenes[0], scenes[1]];

function timestamp(seconds: number) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

export function QaitqandaMedia() {
  const { locale } = useApp();
  const kz = locale === "kz";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [episode, setEpisode] = useState(0);
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    for (const track of Array.from(video.textTracks)) {
      track.mode = track.language === (kz ? "kk" : "ru") ? "showing" : "disabled";
    }
  }, [kz]);

  const selectScene = (index: number, scrollToPlayer = false) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = scenes[index].start;
    setEpisode(index);
    if (scrollToPlayer) video.scrollIntoView({ block: "center" });
  };

  const syncScene = (seconds: number) => {
    const nextIndex = scenes.findIndex((scene) => scene.start > seconds);
    setEpisode(nextIndex === -1 ? scenes.length - 1 : Math.max(0, nextIndex - 1));
  };

  const toggleEvent = (id: string) => {
    setOrder((current) => current.includes(id) ? current.filter((event) => event !== id) : [...current, id]);
    setChecked(false);
  };

  const resetExercise = () => {
    setOrder([]);
    setChecked(false);
  };

  const score = scenes.filter((scene, index) => order[index] === scene.id).length;
  const allCorrect = score === scenes.length;

  return (
    <section id="qaitqanda-media" aria-labelledby="qaitqanda-title" className="mt-6 overflow-hidden rounded-2xl border border-brass/35 bg-[#141d26]">
      <div className="grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 p-4 sm:p-6">
          <div>
            <p className="text-sm font-semibold text-brass-light">{kz ? "«Абай жолы» · Бірінші кітап" : "«Путь Абая» · Первая книга"}</p>
            <h3 id="qaitqanda-title" className="mt-1 font-serif text-3xl font-bold text-parchment">{kz ? "«Қайтқанда»" : "«Возвращение»"}</h3>
            <p className="mt-1 text-sm text-parchment-muted">
              {kz ? "Көркем анимация · қазақша дыбыстама · қазақша және орысша субтитр" : "Анимированные иллюстрации · озвучка на казахском · субтитры на двух языках"}
            </p>
          </div>

          <video ref={videoRef} src={publicPath("/video/qaitqanda.mp4")} controls playsInline preload="metadata"
            poster={publicPath("/images/qaitqanda.webp")} aria-label={kz ? "«Қайтқанда» тарауына бейнешолу" : "Видеообзор главы «Возвращение»"}
            className="aspect-video w-full scroll-mt-24 rounded-xl bg-[#0c1219]"
            onTimeUpdate={(event) => syncScene(event.currentTarget.currentTime)}
            onSeeked={(event) => syncScene(event.currentTarget.currentTime)}
            onError={() => setVideoError(true)}>
            <track kind="captions" src={publicPath("/video/qaitqanda.kk.vtt")} srcLang="kk" label="Қазақша" default={kz} />
            <track kind="subtitles" src={publicPath("/video/qaitqanda.ru.vtt")} srcLang="ru" label="Русский" default={!kz} />
            <a href={publicPath("/video/qaitqanda.mp4")}>{kz ? "Бейнені жүктеу" : "Скачать видео"}</a>
          </video>

          {videoError && (
            <p role="status" className="text-sm text-brass-light">
              {kz ? "Бейне браузерде ойнатылмады." : "Браузер не смог воспроизвести видео."}{" "}
              <a className="underline" href={publicPath("/video/qaitqanda.mp4")}>{kz ? "MP4 файлын ашу" : "Открыть MP4"}</a>
            </p>
          )}

          <div className="flex flex-wrap gap-2" role="group" aria-label={kz ? "Бейненің көріністері" : "Сцены ролика"}>
            {scenes.map((scene, index) => (
              <button key={scene.id} type="button" aria-pressed={episode === index} onClick={() => selectScene(index)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg border border-brass/40 px-3 py-2 text-sm font-semibold ${episode === index ? "bg-brass text-obsidian" : "text-brass-light hover:bg-brass/15"}`}>
                <span className="font-mono text-xs">{timestamp(scene.start)}</span>{scene.title[locale]}
              </button>
            ))}
          </div>
        </div>

        <section aria-labelledby="qaitqanda-order-title" className="min-w-0 border-t border-brass/25 bg-[#19232c] p-4 sm:p-6 lg:border-l lg:border-t-0">
          <h4 id="qaitqanda-order-title" className="font-serif text-2xl font-bold text-parchment">{kz ? "Оқиғалар реті" : "Порядок событий"}</h4>
          <p className="mt-2 text-sm leading-relaxed text-parchment-muted">
            {kz ? "Карточкаларды оқиға ретімен таңдаңыз. Таңдауды алып тастау үшін карточканы қайта басыңыз." : "Выберите карточки по порядку событий. Чтобы снять выбор, нажмите на карточку ещё раз."}
          </p>

          <div className="mt-4 grid gap-2">
            {eventCards.map((scene) => {
              const rank = order.indexOf(scene.id);
              return (
                <button key={scene.id} type="button" aria-pressed={rank >= 0} onClick={() => toggleEvent(scene.id)}
                  className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm leading-snug ${rank >= 0 ? "border-brass/75 bg-brass/15 text-parchment" : "border-brass/25 bg-[#111b25] text-parchment-muted hover:border-brass/60"}`}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-md border text-sm font-bold ${rank >= 0 ? "border-brass bg-brass text-obsidian" : "border-brass/30 text-brass-light"}`} aria-hidden="true">{rank >= 0 ? rank + 1 : "○"}</span>
                  {rank >= 0 && <span className="sr-only">{kz ? "Таңдау реті " : "Позиция в ответе "}{rank + 1}. </span>}
                  <span>{scene.events[locale]}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button className="site-button site-button-gold disabled:opacity-45" disabled={order.length !== scenes.length} type="button" onClick={() => setChecked(true)}>
              <CheckCircle2 size={17} />{kz ? "Ретін тексеру" : "Проверить порядок"}
            </button>
            <button className="site-button site-button-outline disabled:opacity-45" disabled={!order.length} type="button" onClick={resetExercise}>
              <RotateCcw size={15} />{kz ? "Қайта бастау" : "Начать заново"}
            </button>
          </div>

          <div role="status" aria-live="polite">
            {checked && (
              <div className={`mt-4 rounded-lg border px-3 py-3 text-sm ${allCorrect ? "border-emerald-400/45 bg-emerald-400/10 text-emerald-100" : "border-brass/40 bg-brass/10 text-brass-light"}`}>
                <p className="font-semibold">{kz ? "Дұрыс орындағы оқиғалар" : "События на своих местах"} · {score}/{scenes.length}</p>
                {allCorrect ? (
                  <p className="mt-1">
                    {kz ? "Ұлжан Абайға әкесіне әуелі сәлем беруді ескертеді. Осы әрекеттен үлкенді сыйлау дәстүрі көрінеді." : "Улжан просит Абая сначала поприветствовать отца. В этой детали виден обычай почитать старших."}
                  </p>
                ) : (
                  <button type="button" onClick={() => selectScene(1, true)} className="mt-1 min-h-9 text-left font-semibold underline">
                    {kz ? "Кездесу көрінісін қайта қарау" : "Вернуться к сцене встречи"}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="space-y-3 border-t border-brass/25 bg-obsidian p-4 sm:p-6">
        <details className="rounded-lg border border-brass/25 px-4 py-3">
          <summary className="cursor-pointer font-semibold text-parchment">{kz ? "Бейнешолу мәтіні" : "Текст видеообзора"}</summary>
          <ol className="mt-3 grid gap-3">
            {scenes.map((scene) => (
              <li key={scene.id} className="text-sm leading-relaxed text-parchment-muted">
                <span className="mr-2 font-mono text-brass-light">{timestamp(scene.start)}</span>
                {scene.cues.map((cue) => cue[locale]).join(" ")}
              </li>
            ))}
          </ol>
        </details>
        <details className="rounded-lg border border-brass/25 px-4 py-3">
          <summary className="cursor-pointer font-semibold text-parchment">{kz ? "Аудиошолу және аудиокітап" : "Аудиообзор и аудиокнига"}</summary>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-parchment-muted">{kz ? "Қысқаша аудиошолу · қазақша синтезделген дауыс" : "Краткий аудиообзор · синтезированная речь на казахском"}</p>
            <audio controls preload="none" src={publicPath("/audio/qaitqanda-sholu-kk.mp3")} className="w-full max-w-lg" aria-label={kz ? "«Қайтқанда» аудиошолуы" : "Аудиообзор главы «Возвращение»"} />
            <div className="flex flex-wrap gap-3">
              <button type="button" aria-expanded={playerOpen} onClick={() => setPlayerOpen(!playerOpen)} className="site-button site-button-outline">
                <Play size={17} />{playerOpen ? (kz ? "Ойнатқышты жабу" : "Закрыть плеер") : (kz ? "Үзіндінің аудиооқылымын ашу" : "Открыть аудиочтение отрывка")}
              </button>
              <a href="https://adebiportal.kz/kz/audiobooks/view/599" target="_blank" rel="noreferrer" className="site-button site-button-outline">
                <Headphones size={17} />{kz ? "«Әдебиет порталындағы» аудиокітап" : "Аудиокнига на «Әдебиет порталы»"}
              </a>
            </div>
            {playerOpen && (
              <div className="space-y-2">
                <iframe className="aspect-video w-full max-w-3xl rounded-xl" src="https://www.youtube-nocookie.com/embed/cDiZL1zbdvI" title="Абай жолы. Қайтқанда. Қазақша аудиооқылым" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
                <a href="https://www.youtube.com/watch?v=cDiZL1zbdvI" target="_blank" rel="noreferrer" className="inline-block text-sm text-brass-light underline">{kz ? "Жазбаны YouTube-та ашу" : "Открыть запись на YouTube"}</a>
              </div>
            )}
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1 text-sm text-brass-light">
          <a href={abaiZholyText} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 underline"><BookOpen size={17} />{kz ? "Түпнұсқа тарауды оқу" : "Читать оригинал главы на казахском"}</a>
          <Link href="/library/abai-zholy?page=2" className="underline">{kz ? "Оқу мазмұндамасы" : "Учебный пересказ"}</Link>
          <a href={excerptSource} target="_blank" rel="noreferrer" className="underline">{kz ? "Әдістемелік жинақтағы үзінді" : "Отрывок в методическом сборнике"}</a>
        </div>
      </div>
    </section>
  );
}
