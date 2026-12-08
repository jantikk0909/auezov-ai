"use client";

import { isVisitor, publicPath } from "@/lib/browser/visitor";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Copy, Maximize2, Presentation, X } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { useShareOrigin } from "@/lib/qr/useShareOrigin";
import { audienceQr, juryQuizHref } from "@/lib/qr/defense";

const DEFENSE_STEPS = [
  {
    time: "0:00",
    title_kz: "Көрермендерге ортақ QR-кодты көрсету",
    title_ru: "Показать общий QR-код зрителям",
    href: audienceQr.target_url,
    action_kz: "Бағытты ашу",
    action_ru: "Открыть маршрут"
  },
  {
    time: "0:00 – 1:00",
    title_kz: "Концепция, эстетика және 1897–1961 хронологиясы",
    title_ru: "Главная страница «Әуезов әлемі» и интерактивная хронология",
    href: "/",
    action_kz: "Басты бет",
    action_ru: "На главную"
  },
  {
    time: "1:00 – 3:00",
    title_kz: "3D-мұражай («Абай жолы» залы) және ХІХ ғ. Жидебай ауылы",
    title_ru: "Виртуальный 3D-музей + «Шығарма әлеміне саяхат» (Аул XIX века)",
    href: "/museum?room=abai-zholy-hall",
    action_kz: "3D музейге кіру",
    action_ru: "Войти в 3D-музей"
  },
  {
    time: "3:00 – 4:00",
    title_kz: "Цифрлық карта. «Қайтқанда» бағытын аялдамалармен өту",
    title_ru: "Цифровая карта. Маршрут «Қайтқанда» по остановкам",
    href: "/map",
    action_kz: "Картаны ашу",
    action_ru: "Открыть карту"
  },
  {
    time: "4:00 – 5:30",
    title_kz: "Мультимедиалық сабақ және кейіпкерлер графы (Абай — Құнанбай — Зере — Тоғжан)",
    title_ru: "Мультимедийный урок и интерактивный граф персонажей",
    href: "/lessons?stage=3",
    action_kz: "Сабақ пен граф",
    action_ru: "Урок и граф"
  },
  {
    time: "5:30 – 7:00",
    title_kz: "Жюримен QR-интерактив және Мұғалім панеліндегі Live-аналитика",
    title_ru: "Live-ответы жюри по QR и обновление графиков в Панели учителя",
    href: juryQuizHref,
    action_kz: "Тапсырманы ашу",
    action_ru: "Открыть задание"
  },
  {
    time: "7:00 – 8:30",
    title_kz: "«ӘУЕЗОВ AI»: дауыстық «AI Сарапшы» және сократтық «AI Емтихан»",
    title_ru: "Демонстрация «ӘУЕЗОВ AI» (голос + Сократовский экзаменатор с источником)",
    href: "/ai",
    action_kz: "ӘУЕЗОВ AI ашу",
    action_ru: "Открыть ӘУЕЗОВ AI"
  },
  {
    time: "8:30 – 10:00",
    title_kz: "Блиц нәтижесін мұғалім панелінен қарап, қорытындылау",
    title_ru: "Подвести итоги блица по результатам в кабинете учителя",
    href: "/dashboard/teacher",
    action_kz: "Мұғалім панелі",
    action_ru: "Кабинет учителя"
  }
];

export function DefenseScenarioModal() {
  const { defenseModalOpen, setDefenseModalOpen, locale } = useApp();
  const { origin, localOnly } = useShareOrigin();
  const kz = locale === "kz";
  const [projector, setProjector] = useState(false);
  const [qrImage, setQrImage] = useState<{ target: string; src: string }>();
  const [copyStatus, setCopyStatus] = useState<"copied" | "selected" | "">("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const fullscreenOwner = useRef(false);
  const fullscreenRequest = useRef(0);
  const targetLink = origin ? origin + (isVisitor ? publicPath("/jury/") : "/q/" + audienceQr.code) : "";
  const hostname = origin ? new URL(origin).hostname : "";
  const secondOctet = Number(hostname.split(".")[1]);
  const isLocalNetwork = hostname.startsWith("10.") || hostname.startsWith("192.168.")
    || (hostname.startsWith("172.") && secondOctet >= 16 && secondOctet <= 31);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!defenseModalOpen || !dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [defenseModalOpen]);

  useEffect(() => {
    if (!defenseModalOpen || !targetLink) return;
    let cancelled = false;
    QRCode.toDataURL(targetLink, {
      width: 768,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#101820", light: "#ffffff" }
    }).then((src) => {
      if (!cancelled) setQrImage({ target: targetLink, src });
    }).catch(() => {
      if (!cancelled) setQrImage({ target: targetLink, src: "" });
    });
    return () => { cancelled = true; };
  }, [defenseModalOpen, targetLink]);

  useEffect(() => {
    if (!defenseModalOpen) return;
    const onFullscreenChange = () => {
      if (fullscreenOwner.current && document.fullscreenElement !== document.documentElement) {
        fullscreenOwner.current = false;
        setProjector(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      fullscreenRequest.current += 1;
      if (fullscreenOwner.current && document.fullscreenElement === document.documentElement) {
        fullscreenOwner.current = false;
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [defenseModalOpen]);

  const showProjector = () => {
    setProjector(true);
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;

    const currentRequest = ++fullscreenRequest.current;
    void root.requestFullscreen().then(() => {
      if (currentRequest !== fullscreenRequest.current) {
        if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
        return;
      }
      fullscreenOwner.current = document.fullscreenElement === root;
    }).catch(() => {});
  };

  const closeProjector = () => {
    fullscreenRequest.current += 1;
    setProjector(false);
    if (fullscreenOwner.current && document.fullscreenElement === document.documentElement) {
      fullscreenOwner.current = false;
      void document.exitFullscreen().catch(() => {});
    }
  };

  const closeDialog = () => {
    closeProjector();
    setCopyStatus("");
    setDefenseModalOpen(false);
  };

  const copyLink = async () => {
    if (!targetLink) return;
    try {
      await navigator.clipboard.writeText(targetLink);
      setCopyStatus("copied");
    } catch {
      linkRef.current?.focus();
      linkRef.current?.select();
      setCopyStatus("selected");
    }
  };

  if (!defenseModalOpen) return null;

  const source = qrImage?.target === targetLink ? qrImage.src : undefined;
  const qrAlt = kz ? "Қорғау бағытының QR-коды" : "QR-код маршрута защиты";
  const networkTip = localOnly
    ? (kz ? "Телефоннан ашу үшін сайттың жергілікті желідегі мекенжайын пайдаланыңыз." : "Для телефона откройте сайт по его локальному сетевому адресу.")
    : isLocalNetwork
      ? (kz ? "Телефонды осы Wi-Fi желісіне қосып, кодты камерамен сканерлеңіз." : "Подключите телефон к той же сети Wi-Fi и отсканируйте код камерой.")
      : (kz ? "Маршрутты ашу үшін кодты телефон камерасымен сканерлеңіз." : "Отсканируйте код камерой телефона, чтобы открыть маршрут.");

  const qrArtwork = (
    <div className="defense-qr-sheet">
      {source ? (
        <img src={source} alt={qrAlt} width={768} height={768} />
      ) : (
        <p role="status" className="px-4 text-sm font-semibold text-slate-800">
          {source === "" ? (kz ? "Код жүктелмеді. Сілтемені қолданыңыз." : "Код не загрузился. Используйте ссылку.") : (kz ? "QR дайындалуда…" : "Готовим QR…")}
        </p>
      )}
    </div>
  );

  const phoneLink = (
    <div className="mx-auto mt-4 w-full max-w-xl text-left">
      <label htmlFor="defense-link" className="mb-1.5 block text-sm font-semibold text-parchment-muted">{kz ? "Телефонға арналған сілтеме" : "Ссылка для телефона"}</label>
      <div className="flex gap-2">
        <input id="defense-link" ref={linkRef} readOnly value={targetLink} dir="ltr"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-brass/40 bg-[#121b25] px-3 font-mono text-sm text-parchment" />
        <button type="button" disabled={!targetLink} onClick={() => void copyLink()}
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-brass/45 text-brass-light hover:bg-brass/15 disabled:opacity-40"
          aria-label={kz ? "Сілтемені көшіру" : "Скопировать ссылку"}>
          <Copy size={18} />
        </button>
      </div>
      {copyStatus && <p role="status" className="mt-1.5 text-sm text-brass-light">
        {copyStatus === "copied" ? (kz ? "Сілтеме көшірілді." : "Ссылка скопирована.") : (kz ? "Сілтеме белгіленді. Оны көшіріп алыңыз." : "Ссылка выделена. Скопируйте её из поля.")}
      </p>}
    </div>
  );

  return (
    <dialog ref={dialogRef} aria-labelledby="defense-title"
      className={projector ? "defense-dialog defense-projector" : "defense-dialog defense-schedule"}
      onCancel={(event) => {
        event.preventDefault();
        if (projector) closeProjector();
        else closeDialog();
      }}>
      {projector ? (
        <div className="defense-projector-inner">
          <div className="flex justify-center">
            <button type="button" autoFocus onClick={closeProjector} className="site-button site-button-outline">
              <X size={18} />{kz ? "Сценарийге оралу" : "Вернуться к сценарию"}
            </button>
          </div>
          <h2 id="defense-title" className="font-serif text-4xl font-bold text-parchment sm:text-6xl">
            Әуезов әлемі
          </h2>
          {qrArtwork}
          <p className="mx-auto max-w-2xl text-base text-parchment sm:text-xl">{networkTip}</p>
          {phoneLink}
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-brass/25 pb-4">
            <div className="flex items-start gap-3">
              <Presentation className="mt-1 shrink-0 text-brass" size={25} aria-hidden="true" />
              <div>
                <h2 id="defense-title" className="font-serif text-2xl font-bold text-parchment sm:text-3xl">
                  {kz ? "Жобаны қорғау сценарийі" : "Сценарий защиты проекта"}
                </h2>
                <p className="mt-1 text-sm text-parchment-muted">{kz ? "10 минут · көрсетілім реті мен көрерменге арналған QR" : "10 минут · порядок показа и QR для зрителей"}</p>
              </div>
            </div>
            <button type="button" autoFocus aria-label={kz ? "Жабу" : "Закрыть"} onClick={closeDialog}
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-brass/35 text-parchment-muted hover:text-parchment">
              <X size={20} />
            </button>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <section className="rounded-2xl border border-brass/40 bg-[#162029] p-4 text-center sm:p-5">
              <h3 className="mb-3 font-serif text-2xl font-bold text-parchment">{kz ? "Көрермендерге арналған QR" : "QR для зрителей"}</h3>
              {qrArtwork}
              <button type="button" disabled={!source} className="site-button site-button-gold mt-4 disabled:opacity-45" onClick={showProjector}>
                <Maximize2 size={18} />{kz ? "QR-ды үлкен экранда ашу" : "Показать QR на весь экран"}
              </button>
              {phoneLink}
              <p className="mt-2 text-sm leading-relaxed text-parchment-muted">{networkTip}</p>
            </section>

            <ol className="space-y-2">
              {DEFENSE_STEPS.filter((step) => process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" || step.href !== "/dashboard/teacher").map((step) => (
                <li key={step.time} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brass/25 bg-obsidian/70 p-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-brass-light">{step.time}</p>
                    <p className="mt-1 text-sm text-parchment">
                      {isVisitor && step.href === juryQuizHref
                        ? (kz ? "Қазылар алқасына арналған екі сұрақтық блиц" : "Блиц из двух вопросов для жюри")
                        : (kz ? step.title_kz : step.title_ru)}
                    </p>
                  </div>
                  <Link href={step.href} onClick={closeDialog} className="inline-flex min-h-9 shrink-0 items-center rounded-md border border-brass/35 px-2.5 text-sm font-semibold text-brass-light hover:bg-brass/15">
                    {kz ? step.action_kz : step.action_ru}
                  </Link>
                </li>
              ))}
            </ol>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
              <div className="rounded-xl border border-brass/25 p-4">
                <h3 className="font-semibold text-brass-light">{kz ? "Қазақ тілі мен әдебиеті мұғалімі" : "Учитель казахского языка и литературы"}</h3>
                <p className="mt-2 text-sm text-parchment-muted">{kz ? "Тараудың мақсатын айтады, Абайдың іс-әрекетін талдатады және бір жауапты мәтінмен дәлелдетеді." : "Обозначает цель урока, обсуждает поступки Абая и просит подтвердить один ответ текстом главы."}</p>
              </div>
              <div className="rounded-xl border border-brass/25 p-4">
                <h3 className="font-semibold text-brass-light">{kz ? "Цифрлық білім беру мұғалімі" : "Учитель цифрового образования"}</h3>
                <p className="mt-2 text-sm text-parchment-muted">{kz ? "Музей мен картаны көрсетеді, QR-кодты экранға шығарады және соңында блиц нәтижесін ашады." : "Показывает музей и карту, выводит QR-код на экран и в конце открывает результаты блица."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
