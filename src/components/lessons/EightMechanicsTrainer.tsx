"use client";

import { isVisitor } from "@/lib/browser/visitor";
import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle
} from "lucide-react";
import { Locale } from "@/types/platform";
import { useApp } from "@/components/providers/AppContext";

interface SanitizedQuestion {
  id: string;
  question_type:
    | "quiz"
    | "matching"
    | "drag_drop"
    | "timeline"
    | "fill_blanks"
    | "true_false"
    | "essay"
    | "quest";
  topic_tag: string;
  payload: Record<string, any>;
}

interface SubmitResult {
  score: number;
  xpEarned: number;
  pasteDetected: boolean;
  pasteCount: number;
  aiEssayFeedback?: string | null;
  wrongTopics: string[];
  details: {
    questionId: string;
    topicTag: string;
    isCorrect: boolean;
    explanation_kz: string;
    explanation_ru: string;
  }[];
}

const TYPE_LABELS: Record<string, { kz: string; ru: string }> = {
  quiz: { kz: "1. Тест (Quiz)", ru: "1. Тест с выбором (Quiz)" },
  true_false: { kz: "2. Ақиқат / Жалған", ru: "2. Истина / Ложь (True/False)" },
  fill_blanks: { kz: "3. Бос орынды толтыру", ru: "3. Пропущенное слово в цитате" },
  matching: { kz: "4. Сәйкестендіру (Matching)", ru: "4. Сопоставление (Matching)" },
  timeline: { kz: "5. Сюжет хронологиясы (Timeline)", ru: "5. Хронология сюжета (Timeline)" },
  drag_drop: { kz: "6. Топтастыру (Drag & Drop)", ru: "6. Распределение (Drag & Drop)" },
  quest: { kz: "7. Сценарлық квест", ru: "7. Сценарный квест (Quest)" },
  essay: { kz: "8. Әдеби эссе (AI + Мұғалім)", ru: "8. Литературное эссе (AI + Учитель)" }
};

export function EightMechanicsTrainer({
  quizId,
  locale,
  onComplete
}: {
  quizId: string;
  locale: Locale;
  onComplete?: (score: number, xpEarned: number, wrongTopics: string[]) => void;
}) {
  const { refreshUser } = useApp();
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [pasteCount, setPasteCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setResult(null);
    setSubmitError(false);
    setPasteCount(0);
    try {
      const qs: SanitizedQuestion[] = isVisitor
        ? (await import("@/lib/browser/visitor-quiz")).visitorQuestions(quizId)
        : (await (await fetch(`/api/quizzes/${quizId}/start`, { cache: "no-store" })).json()).questions || [];
      setQuestions(qs);

      // Инициализируем дефолтный порядок для Timeline
      const initAns: Record<string, any> = {};
      for (const q of qs) {
        if (q.question_type === "timeline" && Array.isArray(q.payload.events)) {
          initAns[q.id] = q.payload.events.map((ev: { id: string }) => ev.id);
        }
      }
      setAnswers(initAns);
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const moveTimelineItem = (qId: string, idx: number, dir: -1 | 1) => {
    setAnswers((prev) => {
      const arr = [...(prev[qId] || [])];
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, [qId]: arr };
    });
  };

  const assignToBucket = (qId: string, itemId: string, bucketId: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: { ...(prev[qId] || {}), [itemId]: bucketId }
    }));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError(false);
    try {
      let data: SubmitResult;
      if (isVisitor) {
        data = (await import("@/lib/browser/visitor-quiz")).gradeVisitorQuiz(quizId, answers);
      } else {
        const res = await fetch(`/api/quizzes/${quizId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers, pasteCount })
        });
        if (!res.ok) throw new Error("Quiz submission failed");
        data = await res.json();
      }
      setResult(data);
      await refreshUser();
      if (onComplete) {
        onComplete(data.score, data.xpEarned, data.wrongTopics || []);
      }
    } catch {
      setSubmitError(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="museum-card rounded-2xl p-8 text-center text-parchment-muted">
        {locale === "kz"
          ? (isVisitor ? "Сұрақтар жүктелуде…" : "Серверде сұрақтар реті араластырылуда (Анти-чит)...")
          : (isVisitor ? "Загрузка вопросов…" : "Серверное перемешивание вопросов и вариантов (Анти-чит)...")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {submitError && (
        <p role="alert" className="rounded-lg border border-red-400/50 bg-red-500/10 p-3 text-sm text-red-100">
          {locale === "kz" ? "Жауаптарды тексеру сәтсіз аяқталды. Қайта жіберіп көріңіз." : "Не удалось проверить ответы. Попробуйте отправить их ещё раз."}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brass/35 bg-obsidian-light px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-brass-light">
          <ShieldAlert className="h-4 w-4 text-brass" />
          <span>
            {locale === "kz"
              ? (isVisitor ? "Жауаптар осы браузерде тексеріледі." : "Анти-чит белсенді: сұрақтар серверде араластырылды, жауап кілттері клиентке жіберілмейді.")
              : (isVisitor ? "Ответы проверяются в этом браузере." : "Анти-чит активен: порядок вариантов перемешан на сервере, проверка выполняется строго на Backend.")}
          </span>
        </div>
        <button
          type="button"
          onClick={loadQuiz}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brass/40 px-3 py-1.5 text-brass hover:bg-brass/15"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{locale === "kz" ? "Жаңа нұсқа" : "Перемешать заново"}</span>
        </button>
      </div>

      {questions.map((q, idx) => {
        const typeBadge =
          TYPE_LABELS[q.question_type]?.[locale] || q.question_type;
        const prompt =
          locale === "kz" ? q.payload.prompt_kz : q.payload.prompt_ru;
        const detail = result?.details.find((d) => d.questionId === q.id);

        return (
          <div key={q.id} className="museum-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-brass/20 border border-brass/45 px-3 py-1 text-xs font-semibold text-brass-light">
                #{idx + 1} • {typeBadge}
              </span>
              <span className="text-xs text-parchment-dim">{q.topic_tag}</span>
            </div>

            <h4 className="font-serif text-xl sm:text-2xl font-semibold text-parchment">
              {prompt}
            </h4>

            {/* Механика 1 & 7: QUIZ и QUEST */}
            {(q.question_type === "quiz" || q.question_type === "quest") && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(q.payload.options || []).map((opt: any) => {
                  const active = answers[q.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAnswers((p) => ({ ...p, [q.id]: opt.id }))
                      }
                      className={`rounded-xl border p-3.5 text-left text-sm transition-all ${
                        active
                          ? "border-brass bg-brass/25 text-parchment font-semibold"
                          : "border-brass/20 bg-obsidian/80 text-parchment-muted hover:border-brass/50"
                      }`}
                    >
                      {locale === "kz" ? opt.kz : opt.ru}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Механика 2: TRUE / FALSE */}
            {q.question_type === "true_false" && (
              <div className="flex gap-3">
                {[
                  { val: true, kz: "Ақиқат (Дұрыс)", ru: "Истина (Верно)" },
                  { val: false, kz: "Жалған (Қате)", ru: "Ложь (Неверно)" }
                ].map((choice) => {
                  const active = answers[q.id] === choice.val;
                  return (
                    <button
                      key={String(choice.val)}
                      type="button"
                      onClick={() =>
                        setAnswers((p) => ({ ...p, [q.id]: choice.val }))
                      }
                      className={`flex-1 rounded-xl border py-3 text-sm font-semibold transition-all ${
                        active
                          ? "border-brass bg-brass text-obsidian"
                          : "border-brass/25 bg-obsidian text-parchment-muted hover:border-brass/60"
                      }`}
                    >
                      {locale === "kz" ? choice.kz : choice.ru}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Механика 3: FILL IN THE BLANKS */}
            {q.question_type === "fill_blanks" && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(q.payload.wordBank || []).map((word: string) => {
                    const active = answers[q.id] === word;
                    return (
                      <button
                        key={word}
                        type="button"
                        onClick={() =>
                          setAnswers((p) => ({ ...p, [q.id]: word }))
                        }
                        className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-all ${
                          active
                            ? "border-brass bg-brass text-obsidian"
                            : "border-brass/30 bg-obsidian text-parchment hover:border-brass"
                        }`}
                      >
                        «{word}»
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Механика 4: MATCHING */}
            {q.question_type === "matching" && (
              <div className="space-y-3">
                {(q.payload.leftItems || []).map((left: any) => (
                  <div
                    key={left.id}
                    className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-xl border border-brass/20 bg-obsidian/70 p-3"
                  >
                    <div className="sm:col-span-4 font-semibold text-parchment text-sm">
                      {locale === "kz" ? left.kz : left.ru}
                    </div>
                    <div className="sm:col-span-8">
                      <select
                        value={answers[q.id]?.[left.id] || ""}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: {
                              ...(p[q.id] || {}),
                              [left.id]: e.target.value
                            }
                          }))
                        }
                        className="w-full rounded-lg border border-brass/35 bg-obsidian px-3 py-2 text-xs sm:text-sm text-parchment"
                      >
                        <option value="">
                          {locale === "kz"
                            ? "— Сипаттаманы таңдаңыз —"
                            : "— Выберите характеристику —"}
                        </option>
                        {(q.payload.rightItems || []).map((rt: any) => (
                          <option key={rt.id} value={rt.id}>
                            {locale === "kz" ? rt.kz : rt.ru}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Механика 5: TIMELINE */}
            {q.question_type === "timeline" && (
              <div className="space-y-2">
                {(answers[q.id] || []).map((evId: string, posIdx: number) => {
                  const evObj = (q.payload.events || []).find(
                    (e: any) => e.id === evId
                  );
                  if (!evObj) return null;
                  return (
                    <div
                      key={evId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-brass/25 bg-obsidian/85 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3 text-sm text-parchment">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brass/25 font-mono text-xs font-bold text-brass">
                          {posIdx + 1}
                        </span>
                        <span>{locale === "kz" ? evObj.kz : evObj.ru}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTimelineItem(q.id, posIdx, -1)}
                          className="rounded-lg border border-brass/30 p-1.5 text-brass hover:bg-brass/15"
                          title="Up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTimelineItem(q.id, posIdx, 1)}
                          className="rounded-lg border border-brass/30 p-1.5 text-brass hover:bg-brass/15"
                          title="Down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Механика 6: DRAG & DROP (поддержка перетаскивания мышью + тап-назначения для телефонов и досок) */}
            {q.question_type === "drag_drop" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(q.payload.items || []).map((it: any) => {
                    const assignedBucket = answers[q.id]?.[it.id];
                    return (
                      <div
                        key={it.id}
                        draggable
                        onDragStart={() => setDraggedItemId(it.id)}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-brass/35 bg-obsidian px-3 py-2 text-xs sm:text-sm text-parchment cursor-grab"
                      >
                        <span>{locale === "kz" ? it.kz : it.ru}</span>
                        <div className="inline-flex gap-1">
                          {(q.payload.buckets || []).map((b: any) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => assignToBucket(q.id, it.id, b.id)}
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                assignedBucket === b.id
                                  ? "bg-brass text-obsidian"
                                  : "border border-brass/30 text-brass-light hover:bg-brass/15"
                              }`}
                            >
                              {locale === "kz" ? b.kz : b.ru}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(q.payload.buckets || []).map((b: any) => {
                    const inBucket = (q.payload.items || []).filter(
                      (it: any) => answers[q.id]?.[it.id] === b.id
                    );
                    return (
                      <div
                        key={b.id}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedItemId) {
                            assignToBucket(q.id, draggedItemId, b.id);
                            setDraggedItemId(null);
                          }
                        }}
                        className="min-h-[96px] rounded-xl border-2 border-dashed border-brass/40 bg-obsidian/60 p-3"
                      >
                        <div className="text-xs font-bold uppercase tracking-wider text-brass mb-2">
                          {locale === "kz" ? b.kz : b.ru}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {inBucket.map((it: any) => (
                            <span
                              key={it.id}
                              className="rounded-lg bg-brass/20 border border-brass/50 px-2.5 py-1 text-xs text-parchment"
                            >
                              {locale === "kz" ? it.kz : it.ru}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Механика 8: ESSAY с индикатором onPaste для преподавателя */}
            {q.question_type === "essay" && (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={answers[q.id] || ""}
                  onPaste={() => setPasteCount((c) => c + 1)}
                  onChange={(e) =>
                    setAnswers((p) => ({ ...p, [q.id]: e.target.value }))
                  }
                  placeholder={
                    locale === "kz"
                      ? "Өз ойыңызды дәлелдермен жазыңыз («Қайтқанда», «Қат-қабатта» тараулары негізінде)..."
                      : "Напишите развёрнутое рассуждение своими словами с опорой на эпизоды романа..."
                  }
                  className="w-full rounded-xl border border-brass/35 bg-obsidian p-4 text-sm text-parchment focus:border-brass focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between text-xs text-parchment-dim">
                  <span>
                    {locale === "kz" ? "Сөз саны:" : "Слов:"}{" "}
                    {String(answers[q.id] || "")
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length}
                  </span>
                  {pasteCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {locale === "kz"
                        ? `Көшіріп қою (onPaste) тіркелді: ${pasteCount} рет (мұғалімге көрсетіледі)`
                        : `Зафиксирована вставка текста (onPaste: ${pasteCount}) — индикатор передан учителю`}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Пояснение после отправки формы */}
            {detail && (
              <div
                className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm ${
                  detail.isCorrect
                    ? "border-emerald-400/50 bg-emerald-steppe/35 text-parchment"
                    : "border-red-400/40 bg-red-950/35 text-red-100"
                }`}
              >
                {detail.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div>
                  {locale === "kz" ? detail.explanation_kz : detail.explanation_ru}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Кнопка отправки и итоговый результат с XP */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-brass/45 bg-obsidian-light p-5">
        <div>
          <div className="font-serif text-xl font-bold text-parchment">
            {locale === "kz"
              ? (isVisitor ? "Жауаптарды тексеру" : "Жауаптарды серверлік тексеруге жіберу")
              : (isVisitor ? "Проверить ответы" : "Отправить ответы на серверную автопроверку")}
          </div>
          <p className="text-xs text-parchment-muted">
            {locale === "kz"
              ? (isVisitor ? "Нәтиже бірден көрсетіледі." : "Нәтиже бірден есептеліп, XP ұпайлары мен Мұғалім панеліндегі статистика жаңарады.")
              : (isVisitor ? "Результат появится сразу после проверки." : "Баллы, XP и live-статистика в Панели преподавателя обновятся мгновенно.")}
          </p>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 rounded-xl bg-brass px-6 py-3.5 text-sm font-bold text-obsidian shadow-brassGlow hover:bg-brass-light transition-all"
        >
          <Sparkles className="h-4 w-4" />
          <span>
            {submitting
              ? "..."
              : locale === "kz"
              ? "Тапсырманы аяқтау және тексеру"
              : "Проверить и получить XP"}
          </span>
        </button>
      </div>

      {result && (
        <div className="museum-card rounded-3xl border-2 border-brass p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-brass p-3 text-obsidian">
                <Award className="h-7 w-7" />
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-brass">
                  {locale === "kz" ? "НӘТИЖЕ ЖӘНЕ XP МАРАПАТЫ" : "РЕЗУЛЬТАТ И НАЧИСЛЕНИЕ ОПЫТА"}
                </div>
                <div className="font-serif text-3xl font-bold text-parchment">
                  {result.score}%{!isVisitor && ` • +${result.xpEarned} XP`}
                </div>
              </div>
            </div>
          </div>

          {result.aiEssayFeedback && (
            <div className="rounded-2xl border border-brass/40 bg-obsidian/90 p-4 text-sm text-parchment">
              {result.aiEssayFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
