"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  FilePlus2,
  ShieldCheck,
  Sparkles,
  UserCheck
} from "lucide-react";
import { useApp } from "@/components/providers/AppContext";

export default function AdminDashboardPage() {
  const { locale } = useApp();
  const [data, setData] = useState<any>(null);

  // CMS: Добавление музейного экспоната
  const [exTitle, setExTitle] = useState("");
  const [exYear, setExYear] = useState("1947 ж. • Алматы");
  const [exDesc, setExDesc] = useState("");
  const [cmsStatus, setCmsStatus] = useState("");

  // RAG: Загрузка и индексация нового филологического источника
  const [docTitle, setDocTitle] = useState("");
  const [docAuthor, setDocAuthor] = useState("М. Әуезов мұрағаты");
  const [docChapter, setDocChapter] = useState("Архивтік жазба");
  const [docContent, setDocContent] = useState("");
  const [ragStatus, setRagStatus] = useState("");

  const loadAdmin = useCallback(async () => {
    const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
    const json = await res.json();
    setData(json);
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const verifyTeacher = async (userId: string) => {
    await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_teacher", targetUserId: userId })
    });
    await loadAdmin();
  };

  const changeRole = async (userId: string, newRole: string) => {
    await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change_role", targetUserId: userId, newRole })
    });
    await loadAdmin();
  };

  const handleAddExhibit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exTitle.trim() || !exDesc.trim()) return;
    await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_exhibit",
        room_id: "room-abai-zholy",
        title_kz: exTitle.trim(),
        title_ru: exTitle.trim(),
        year_label: exYear,
        description_kz: exDesc.trim(),
        fact_type: "historical"
      })
    });
    setExTitle("");
    setExDesc("");
    setCmsStatus(
      locale === "kz"
        ? "Экспонат 3D-мұражайға қосылды және аудит журналына тіркелді!"
        : "Экспонат добавлен в 3D-музей и зафиксирован в audit_logs!"
    );
    await loadAdmin();
  };

  const handleIndexRag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    setRagStatus("Векторизация чанков (1536 dims)...");
    const res = await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "index_rag_source",
        title: docTitle.trim(),
        author: docAuthor.trim(),
        chapterRef: docChapter.trim(),
        pageRef: "1–4 беттер",
        content: docContent.trim()
      })
    });
    const json = await res.json();
    setDocTitle("");
    setDocContent("");
    setRagStatus(
      locale === "kz"
        ? `Сәтті индекстелді: ${json.createdChunks} векторлық чанк ӘУЕЗОВ AI базасына қосылды!`
        : `Успешно проиндексировано: добавлено ${json.createdChunks} чанков (vector 1536) в базу ӘУЕЗОВ AI!`
    );
    await loadAdmin();
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-parchment-muted">
        Әкімші панелі жүктелуде...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <span className="text-xs uppercase tracking-[0.26em] text-brass">
          ӘКІМШІ ПАНЕЛІ • RBAC • CMS • RAG БАЗАСЫ • AUDIT LOGS
        </span>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-parchment">
          {locale === "kz"
            ? "Платформаны басқару және академиялық верификация"
            : "Панель администратора и научной модерации"}
        </h1>
      </div>

      {/* Сводка БД (22 таблицы) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="museum-card rounded-2xl p-4">
          <div className="text-xs text-parchment-dim">Шығармалар (works)</div>
          <div className="font-serif text-3xl font-bold text-brass">
            {data.counts.works}
          </div>
        </div>
        <div className="museum-card rounded-2xl p-4">
          <div className="text-xs text-parchment-dim">Экспонаттар (exhibits)</div>
          <div className="font-serif text-3xl font-bold text-brass">
            {data.counts.exhibits}
          </div>
        </div>
        <div className="museum-card rounded-2xl p-4">
          <div className="text-xs text-parchment-dim">Карта нүктелері (locations)</div>
          <div className="font-serif text-3xl font-bold text-brass">
            {data.counts.locations}
          </div>
        </div>
        <div className="museum-card rounded-2xl p-4">
          <div className="text-xs text-parchment-dim">RAG векторлық чанктар</div>
          <div className="font-serif text-3xl font-bold text-emerald-300">
            {data.counts.chunks}
          </div>
        </div>
      </div>

      {/* RBAC: Управление пользователями и верификация преподавателей */}
      <div className="museum-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-brass">
          <UserCheck className="h-5 w-5" />
          <h2 className="font-serif text-2xl font-bold text-parchment">
            {locale === "kz"
              ? "Пайдаланушылар, мұғалімдерді верификациялау және RBAC"
              : "Управление пользователями, верификация преподавателей и RBAC"}
          </h2>
        </div>

        <div className="space-y-2.5">
          {data.users.map((u: any) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brass/25 bg-obsidian p-3.5 text-xs sm:text-sm"
            >
              <div>
                <span className="font-semibold text-parchment">{u.full_name}</span>{" "}
                <span className="text-parchment-dim">({u.email})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!u.is_verified ? (
                  <button
                    type="button"
                    onClick={() => verifyTeacher(u.id)}
                    className="rounded-lg bg-brass px-3 py-1 text-xs font-bold text-obsidian"
                  >
                    {locale === "kz" ? "Верификациялау ✓" : "Подтвердить учителя ✓"}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Расталған
                  </span>
                )}

                <select
                  value={u.role}
                  onChange={(e) => changeRole(u.id, e.target.value)}
                  className="rounded-lg border border-brass/35 bg-obsidian-light px-2.5 py-1 text-xs text-parchment"
                >
                  <option value="student">student</option>
                  <option value="teacher">teacher</option>
                  <option value="admin">admin</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CMS Контента + Управление векторной базой знаний ӘУЕЗОВ AI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAddExhibit}
          className="lg:col-span-6 museum-card rounded-2xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2 text-brass">
            <FilePlus2 className="h-5 w-5" />
            <h3 className="font-serif text-xl font-bold text-parchment">
              {locale === "kz"
                ? "CMS: 3D-мұражайға жаңа экспонат қосу"
                : "CMS: Добавление экспоната в 3D-музей"}
            </h3>
          </div>
          <input
            type="text"
            required
            value={exTitle}
            onChange={(e) => setExTitle(e.target.value)}
            placeholder="Экспонат атауы / Название экспоната..."
            className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2.5 text-sm text-parchment"
          />
          <input
            type="text"
            value={exYear}
            onChange={(e) => setExYear(e.target.value)}
            className="w-full rounded-xl border border-brass/30 bg-obsidian px-3.5 py-2 text-xs text-parchment"
          />
          <textarea
            rows={3}
            required
            value={exDesc}
            onChange={(e) => setExDesc(e.target.value)}
            placeholder="Тарихи анықтамасы мен транскрипциясы..."
            className="w-full rounded-xl border border-brass/30 bg-obsidian p-3 text-xs text-parchment"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-brass py-2.5 text-xs font-bold text-obsidian"
          >
            {locale === "kz" ? "Экспозицияға жариялау" : "Опубликовать в экспозиции"}
          </button>
          {cmsStatus && <div className="text-xs text-emerald-300">{cmsStatus}</div>}
        </form>

        {/* Индексатор базы знаний ӘУЕЗОВ AI */}
        <form
          onSubmit={handleIndexRag}
          className="lg:col-span-6 museum-card rounded-2xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2 text-brass">
            <Database className="h-5 w-5" />
            <h3 className="font-serif text-xl font-bold text-parchment">
              {locale === "kz"
                ? "ӘУЕЗОВ AI білім базасын толықтыру және қайта индекстеу"
                : "Индексация нового источника в векторную базу RAG (1536)"}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Кітап / мақала атауы"
              className="rounded-xl border border-brass/30 bg-obsidian px-3 py-2 text-xs text-parchment"
            />
            <input
              type="text"
              value={docAuthor}
              onChange={(e) => setDocAuthor(e.target.value)}
              placeholder="Авторы"
              className="rounded-xl border border-brass/30 bg-obsidian px-3 py-2 text-xs text-parchment"
            />
          </div>
          <input
            type="text"
            value={docChapter}
            onChange={(e) => setDocChapter(e.target.value)}
            placeholder="Тарау / сілтеме"
            className="w-full rounded-xl border border-brass/30 bg-obsidian px-3 py-2 text-xs text-parchment"
          />
          <textarea
            rows={3}
            required
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            placeholder={
              locale === "kz"
                ? "Ғылыми дереккөз мәтінін қойыңыз (автоматты чанк + vector 1536 индексация)..."
                : "Вставьте верифицированный текст монографии или статьи для векторизации..."
            }
            className="w-full rounded-xl border border-brass/30 bg-obsidian p-3 text-xs text-parchment"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-brass py-2.5 text-xs font-bold text-obsidian"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {locale === "kz"
                ? "Векторлық базаға индекстеу"
                : "Проиндексировать в RAG"}
            </span>
          </button>
          {ragStatus && <div className="text-xs text-emerald-300">{ragStatus}</div>}
        </form>
      </div>

      {/* Журнал академического аудита (audit_logs) */}
      <div className="museum-card rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-brass">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="font-serif text-2xl font-bold text-parchment">
            {locale === "kz"
              ? "Аудит және ғылыми шынайылық журналы (audit_logs)"
              : "Журнал аудита и академической верификации (audit_logs)"}
          </h2>
        </div>

        <div className="space-y-2">
          {data.auditLogs.map((log: any) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brass/20 bg-obsidian/85 px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-brass">{log.actor_name}: </span>
                <span className="text-parchment">{log.action}</span>
              </div>
              <span className="font-mono text-parchment-dim">
                {log.entity_ref} • {String(log.timestamp).slice(0, 19).replace("T", " ")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
