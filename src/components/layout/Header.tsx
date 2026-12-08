"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Eye, Menu, Monitor, Presentation, Settings2, UserRound, Volume2, VolumeX, X, Zap } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";

export function Header() {
  const pathname = usePathname();
  const {
    locale, setLocale, t, liteMode, setLiteMode, a11yMode, setA11yMode,
    boardMode, setBoardMode, kuiPlaying, toggleKui, kuiVolume, setKuiVolume,
    user, setDefenseModalOpen
  } = useApp();
  const [panel, setPanel] = useState<"menu" | "settings" | null>(null);
  const kz = locale === "kz";

  useEffect(() => {
    if (!panel) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [panel]);

  const navItems = [
    { href: "/museum", label: kz ? "3D музей" : "3D-музей" },
    { href: "/map", label: kz ? "Карта" : "Карта" },
    { href: "/library", label: kz ? "Кітапхана" : "Библиотека" },
    { href: "/lessons", label: kz ? "Сабақтар" : "Уроки" },
    { href: "/qr", label: "QR" },
    { href: "/ai", label: kz ? "Әуезов AI" : "Ауэзов AI" },
    { href: "/world", label: kz ? "3D саяхат" : "3D-путешествие" }
  ];

  const cabinetHref = user ? `/dashboard/${user.role}` : "/login";
  const cabinetLabel = user ? t(`${user.role}Cabinet`) : (kz ? "Кіру" : "Войти");
  const settingItems = [
    { icon: Zap, label: t("liteMode"), active: liteMode, toggle: () => setLiteMode(!liteMode) },
    { icon: Eye, label: t("a11yMode"), active: a11yMode, toggle: () => setA11yMode(!a11yMode) },
    { icon: Monitor, label: t("boardMode"), active: boardMode, toggle: () => setBoardMode(!boardMode) }
  ];
  const navLinks = navItems.map(({ href, label }) => (
    <Link key={href} href={href} onClick={() => setPanel(null)}
      aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}>
      {label}
    </Link>
  ));

  return (
    <header className="site-header">
      <div className="site-container site-header-inner">
        <Link className="site-brand" href="/" onClick={() => setPanel(null)}>
          <span className="site-brand-mark"><BookOpen size={22} strokeWidth={1.5} /></span>
          <span>Әуезов әлемі</span>
        </Link>
        <nav className="site-nav" aria-label={kz ? "Негізгі бөлімдер" : "Основные разделы"}>{navLinks}</nav>
        <div className="site-header-actions">
          <button type="button" className="site-icon-button" onClick={() => setPanel(panel === "settings" ? null : "settings")}
            aria-label={kz ? "Баптаулар" : "Настройки"} aria-expanded={panel === "settings"} aria-controls="site-settings">
            <Settings2 size={18} />
          </button>
          <button className="site-language" type="button" onClick={() => setLocale(kz ? "ru" : "kz")}
            aria-label={kz ? "Переключить на русский" : "Қазақшаға ауысу"}>{kz ? "ҚАЗ" : "РУС"}</button>
          {process.env.NEXT_PUBLIC_AUEZOV_VISITOR !== "1" && <Link className="site-account" href={cabinetHref} onClick={() => setPanel(null)}
            aria-label={user?.fullName || cabinetLabel}>
            <UserRound size={17} /><span>{cabinetLabel}</span>
          </Link>}
          <button type="button" className="site-icon-button site-mobile-menu" onClick={() => setPanel(panel === "menu" ? null : "menu")}
            aria-label={kz ? "Мәзір" : "Меню"} aria-expanded={panel === "menu"} aria-controls="mobile-site-nav">
            {panel === "menu" ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        {panel === "settings" && (
          <div id="site-settings" className="site-settings">
            {settingItems.map(({ icon: Icon, label, active, toggle }) => (
              <button key={label} type="button" aria-pressed={active} onClick={toggle}><Icon size={17} />{label}</button>
            ))}
            <button type="button" aria-pressed={kuiPlaying} onClick={toggleKui}>
              {kuiPlaying ? <Volume2 size={17} /> : <VolumeX size={17} />}{t("kuiAudio")}
            </button>
            <input type="range" min={0} max={1} step={0.05} value={kuiVolume}
              aria-label={kz ? "Күйдің дыбыс деңгейі" : "Громкость кюя"} onChange={(event) => setKuiVolume(Number(event.target.value))} />
            <button type="button" onClick={() => { setPanel(null); setDefenseModalOpen(true); }}><Presentation size={17} />{t("defenseGuide")}</button>
          </div>
        )}
      </div>
      {panel === "menu" && <nav className="site-container site-nav-mobile" id="mobile-site-nav" aria-label={kz ? "Негізгі бөлімдер" : "Основные разделы"}>{navLinks}</nav>}
    </header>
  );
}
