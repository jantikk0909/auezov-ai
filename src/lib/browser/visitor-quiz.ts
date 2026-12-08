import { SEED_QUESTIONS } from "../../../db/seed/lessons-and-quizzes";

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function practiceQuestions(quizId: string) {
  return SEED_QUESTIONS.filter((item) => item.quiz_id === quizId && item.question_type !== "essay");
}

export function visitorQuestions(quizId: string) {
  return shuffle(practiceQuestions(quizId)).map(({ id, question_type, topic_tag, payload }) => {
    const shuffledPayload = { ...payload };
    for (const key of ["options", "wordBank", "rightItems", "events", "items"]) {
      const options = payload[key];
      if (Array.isArray(options)) shuffledPayload[key] = shuffle(options);
    }
    return { id, question_type, topic_tag, payload: shuffledPayload };
  });
}

function matchesAnswer(answer: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return Array.isArray(answer) && answer.length === expected.length && expected.every((item, i) => matchesAnswer(answer[i], item));
  }
  if (expected && typeof expected === "object") {
    return Boolean(answer && typeof answer === "object" &&
      Object.entries(expected).every(([key, value]) => matchesAnswer((answer as Record<string, unknown>)[key], value)));
  }
  if (typeof answer === "string" && typeof expected === "string") {
    return answer.trim().toLocaleLowerCase() === expected.trim().toLocaleLowerCase();
  }
  return answer === expected;
}

export function gradeVisitorQuiz(quizId: string, answers: Record<string, unknown>) {
  const details = practiceQuestions(quizId).map((question) => ({
    questionId: question.id,
    topicTag: question.topic_tag,
    isCorrect: matchesAnswer(answers[question.id], question.correctAnswer),
    explanation_kz: question.explanation.kz,
    explanation_ru: question.explanation.ru
  }));
  const wrongTopics = details.filter((detail) => !detail.isCorrect).map((detail) => detail.topicTag);
  return {
    details,
    wrongTopics,
    score: details.length ? Math.round((1 - wrongTopics.length / details.length) * 100) : 0,
    xpEarned: 0,
    pasteDetected: false,
    pasteCount: 0
  };
}
