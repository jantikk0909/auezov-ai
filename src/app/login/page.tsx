"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, LogOut, ShieldCheck, Sparkles, User } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { UserRole } from "@/types/platform";
import { OrnamentDivider } from "@/components/layout/OrnamentDivider";

export default function LoginPage() {
  const router = useRouter();
  const { locale, user, refreshUser } = useApp();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleCode, setRoleCode] = useState<UserRole>("student");
  const [inviteCode, setInviteCode] = useState("ABAI-11A");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const redirectByRole = (role: UserRole) => {
    if (role === "admin") router.push("/dashboard/admin");
    else if (role === "teacher") router.push("/dashboard/teacher");
    else router.push("/dashboard/student");
  };

  const handleQuickDemo = async (demoRole: UserRole) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo", demoRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login error");
      await refreshUser();
      redirectByRole(data.role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: tab,
          email,
          password,
          fullName,
          roleCode,
          inviteCode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auth failed");
      await refreshUser();
      redirectByRole(data.role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auth error");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="text-xs uppercase tracking-[0.28em] text-brass">
          RBAC • БІРЫҢҒАЙ АВТОРИЗАЦИЯ ЖӘНЕ ПРОГРЕСС
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-bold text-parchment">
          {locale === "kz"
            ? "Экожүйеге кіру және рөлдік кабинеттер"
            : "Вход в экосистему и ролевые кабинеты"}
        </h1>
      </div>

      <OrnamentDivider variant="koshkar" />

      {user && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-light/60 bg-emerald-steppe/30 p-4">
          <div>
            <div className="text-xs text-brass-light">
              {locale === "kz" ? "Белсенді сессия" : "Активная сессия"}
            </div>
            <div className="text-lg font-semibold text-parchment">
              {user.fullName} ({user.email}) —{" "}
              <span className="uppercase text-brass">{user.role}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => redirectByRole(user.role)}
              className="rounded-lg bg-brass px-4 py-2 text-xs font-semibold text-obsidian"
            >
              {locale === "kz" ? "Кабинетке өту" : "Открыть кабинет"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brass/40 px-3 py-2 text-xs text-parchment hover:bg-white/5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{locale === "kz" ? "Шығу" : "Выйти"}</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Быстрый вход по ролям в 1 клик (для защиты и демонстрации) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="museum-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-brass mb-2">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                {locale === "kz"
                  ? "Қорғау мен пилотқа арналған 1-клик кіру"
                  : "Мгновенный демо-вход по ролям (1 клик)"}
              </span>
            </div>
            <p className="text-sm text-parchment-muted mb-5">
              {locale === "kz"
                ? "Платформаның үш деңгейлі рөлдік моделін (Оқушы, Мұғалім, Әкімші) бір батырмамен тексеріңіз:"
                : "Проверьте все три кабинета платформы с предзаполненной аналитикой, эссе и правами доступа:"}
            </p>

            <div className="space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo("student")}
                className="w-full flex items-center justify-between rounded-xl border border-brass/35 bg-obsidian-light p-4 text-left hover:border-brass transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-brass/15 p-2.5 text-brass">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-parchment">
                      {locale === "kz"
                        ? "Оқушы кабинеті • Айзере Серікқызы"
                        : "Кабинет ученика • Айзере Сериккызы"}
                    </div>
                    <div className="text-xs text-parchment-muted">
                      11 «А» сыныбы • 340 XP • «Әдебиет зерттеушісі»
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brass">Кіру →</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo("teacher")}
                className="w-full flex items-center justify-between rounded-xl border border-brass/35 bg-obsidian-light p-4 text-left hover:border-brass transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-emerald-steppe/70 p-2.5 text-parchment">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-parchment">
                      {locale === "kz"
                        ? "Мұғалім панелі • Гүлнәр Қасымқызы"
                        : "Панель преподавателя • Гульнар Касымовна"}
                    </div>
                    <div className="text-xs text-parchment-muted">
                      ҚМЖ AI-генераторы • Live-жылу картасы • Excel (.xlsx)
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brass">Кіру →</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo("admin")}
                className="w-full flex items-center justify-between rounded-xl border border-brass/35 bg-obsidian-light p-4 text-left hover:border-brass transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-terracotta/50 p-2.5 text-parchment">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-parchment">
                      {locale === "kz"
                        ? "Әкімші панелі • Ғылыми модерация"
                        : "Панель администратора • CMS и база RAG"}
                    </div>
                    <div className="text-xs text-parchment-muted">
                      RBAC верификация • RAG индексация • Audit Logs
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brass">Кіру →</span>
              </button>
            </div>
          </div>
        </div>

        {/* Классическая форма входа и регистрации по коду класса */}
        <div className="lg:col-span-6">
          <div className="museum-card rounded-2xl p-6">
            <div className="mb-5 flex rounded-xl border border-brass/25 bg-obsidian p-1">
              <button
                type="button"
                onClick={() => setTab("login")}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  tab === "login" ? "bg-brass text-obsidian" : "text-parchment-muted"
                }`}
              >
                {locale === "kz" ? "Жүйеге кіру" : "Вход по Email"}
              </button>
              <button
                type="button"
                onClick={() => setTab("register")}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  tab === "register" ? "bg-brass text-obsidian" : "text-parchment-muted"
                }`}
              >
                {locale === "kz" ? "Тіркелу (Сынып кодымен)" : "Регистрация"}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === "register" && (
                <div>
                  <label className="block text-xs text-parchment-muted mb-1">
                    {locale === "kz" ? "Аты-жөні (Толық)" : "ФИО полностью"}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Мысалы: Әлихан Нұрғалиұлы"
                    className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2.5 text-sm text-parchment focus:border-brass focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-parchment-muted mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2.5 text-sm text-parchment focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-parchment-muted mb-1">
                  {locale === "kz" ? "Құпиясөз" : "Пароль"}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2.5 text-sm text-parchment focus:border-brass focus:outline-none"
                />
              </div>

              {tab === "register" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-parchment-muted mb-1">
                        {locale === "kz" ? "Рөліңіз" : "Ваша роль"}
                      </label>
                      <select
                        value={roleCode}
                        onChange={(e) => setRoleCode(e.target.value as UserRole)}
                        className="w-full rounded-xl border border-brass/30 bg-obsidian px-3 py-2.5 text-sm text-parchment"
                      >
                        <option value="student">
                          {locale === "kz" ? "Оқушы / Студент" : "Учащийся"}
                        </option>
                        <option value="teacher">
                          {locale === "kz" ? "Мұғалім" : "Преподаватель"}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-parchment-muted mb-1">
                        {locale === "kz" ? "Сынып коды" : "Код класса"}
                      </label>
                      <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="ABAI-11A"
                        className="w-full rounded-xl border border-brass/30 bg-obsidian px-3 py-2.5 text-sm text-parchment"
                      />
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brass py-3 text-sm font-bold text-obsidian hover:bg-brass-light transition-colors"
              >
                {loading
                  ? "..."
                  : tab === "login"
                  ? locale === "kz"
                    ? "Кіру"
                    : "Войти в систему"
                  : locale === "kz"
                  ? "Аккаунт құру"
                  : "Зарегистрироваться"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
