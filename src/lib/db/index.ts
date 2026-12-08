import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { SEED_WORKS } from "@db/seed/works";
import { SEED_CHARACTERS } from "@db/seed/characters";
import { SEED_MUSEUM_ROOMS, SEED_EXHIBITS } from "@db/seed/museum-and-world";
import { SEED_LOCATIONS, SEED_ROUTES } from "@db/seed/locations";
import { SEED_LESSONS, SEED_QUIZZES, SEED_QUESTIONS } from "@db/seed/lessons-and-quizzes";
import { SEED_AI_DOCUMENTS, SEED_AI_CHUNKS } from "@db/seed/rag-corpus";
import { DEMO_ACCOUNT_IDS, hashAnswerKey } from "@/lib/auth/session";
import { audienceQr, juryQuizHref } from "@/lib/qr/defense";
import { abaiZholyText } from "@/lib/lessons/reading-sources";
import {
  buildDeterministicEmbedding1536,
  computeLevelFromXp,
  tokenizeNormalized
} from "./vector-math";

declare global {
  // eslint-disable-next-line no-var
  var __auezovSqliteDb: DatabaseSync | undefined;
}

const lessonContentVersion = 2;
const demoReadingBookmarks = [
  {
    id: "bm-1",
    type: "quote",
    title: "«Абай жолы», І тарау («Қайтқанда»)",
    text: "«Үш күндік жолдың бүгінгі, соңғы күніне бала шәкірт барын салды.»",
    url: abaiZholyText
  },
  {
    id: "bm-2",
    type: "exhibit",
    title: "«Абай» романының бірінші кітабы: қолжазба үлгісі",
    text: "3-зал. Абай жолы экспозициясы",
    url: "/museum?room=abai-zholy-hall"
  }
];

function initSqliteDatabase(): DatabaseSync {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "auezov_world.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "db", "schema.sqlite.sql"),
    "utf-8"
  );
  db.exec(schemaSql);

  const roleCount = db
    .prepare("SELECT COUNT(*) as cnt FROM roles")
    .get() as { cnt: number };

  if (!roleCount || Number(roleCount.cnt) === 0) {
    seedDatabase(db);
  } else {
    refreshLessonContent(db);
  }

  db.prepare(
    `INSERT INTO qr_codes (id, code, creator_id, label_kz, label_ru, entity_type, target_url, created_at)
     SELECT ?, ?, users.id, ?, ?, ?, ?, ? FROM users WHERE users.id = 'user-teacher-demo'
     ON CONFLICT(code) DO NOTHING`
  ).run(audienceQr.id, audienceQr.code, audienceQr.label_kz, audienceQr.label_ru,
    audienceQr.entity_type, audienceQr.target_url, new Date().toISOString());

  return db;
}

function writeLessonQuizzes(db: DatabaseSync) {
  const saveQuiz = db.prepare(`
    INSERT INTO quizzes (id, lesson_id, title_kz, title_ru, type, time_limit, xp_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET title_kz = excluded.title_kz, title_ru = excluded.title_ru
  `);
  const saveQuestion = db.prepare(`
    INSERT INTO questions (id, quiz_id, question_type, topic_tag, payload_json, correct_answer_hash, explanation_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET question_type = excluded.question_type, topic_tag = excluded.topic_tag,
      payload_json = excluded.payload_json, correct_answer_hash = excluded.correct_answer_hash,
      explanation_json = excluded.explanation_json
  `);
  const hasLesson = db.prepare("SELECT 1 FROM lessons WHERE id = ?");
  const savedQuizIds = new Set<string>();
  for (const quiz of SEED_QUIZZES) {
    if (!hasLesson.get(quiz.lesson_id)) continue;
    saveQuiz.run(quiz.id, quiz.lesson_id, quiz.title_kz, quiz.title_ru, quiz.type, quiz.time_limit, quiz.xp_reward);
    savedQuizIds.add(quiz.id);
  }
  for (const question of SEED_QUESTIONS) {
    if (!savedQuizIds.has(question.quiz_id)) continue;
    saveQuestion.run(
      question.id, question.quiz_id, question.question_type, question.topic_tag,
      JSON.stringify(question.payload), hashAnswerKey(question.correctAnswer),
      JSON.stringify({ ...question.explanation, __canonicalAnswer: question.correctAnswer })
    );
  }
}

function writeAiChunks(db: DatabaseSync, chunks: typeof SEED_AI_CHUNKS) {
  const saveChunk = db.prepare(`
    INSERT INTO ai_chunks (id, document_id, content_kz, content_ru, chapter_ref, page_ref, target_url, embedding_json, keywords_norm)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET content_kz = excluded.content_kz, content_ru = excluded.content_ru,
      chapter_ref = excluded.chapter_ref, page_ref = excluded.page_ref, target_url = excluded.target_url,
      embedding_json = excluded.embedding_json, keywords_norm = excluded.keywords_norm
  `);
  for (const chunk of chunks) {
    const text = `${chunk.content_kz} ${chunk.content_ru} ${chunk.chapter_ref} ${chunk.keywords.join(" ")}`;
    saveChunk.run(
      chunk.id, chunk.document_id, chunk.content_kz, chunk.content_ru, chunk.chapter_ref,
      chunk.page_ref, chunk.target_url, JSON.stringify(buildDeterministicEmbedding1536(text, 1536)),
      Array.from(new Set(tokenizeNormalized(text))).join(" ")
    );
  }
}

function writeLessons(db: DatabaseSync) {
  const save = db.prepare(`
    INSERT INTO lessons (id, slug, work_id, author_id, title_kz, title_ru, grade, duration_min, deadline, stages_json, is_published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET stages_json = excluded.stages_json
  `);
  for (const lesson of SEED_LESSONS) {
    save.run(lesson.id, lesson.slug, lesson.work_id, lesson.author_id, lesson.title_kz, lesson.title_ru,
      lesson.grade, lesson.duration_min, lesson.deadline || null, JSON.stringify(lesson.stages), lesson.is_published ? 1 : 0);
  }
}

function writeCharacters(db: DatabaseSync) {
  const save = db.prepare(`
    INSERT INTO characters (id, work_id, name_kz, name_ru, archetype_kz, archetype_ru, bio_kz, bio_ru, quotes_json, relations_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET archetype_kz = excluded.archetype_kz, archetype_ru = excluded.archetype_ru,
      bio_kz = excluded.bio_kz, bio_ru = excluded.bio_ru, quotes_json = excluded.quotes_json, relations_json = excluded.relations_json
  `);
  for (const character of SEED_CHARACTERS) {
    save.run(character.id, character.work_id, character.name_kz, character.name_ru, character.archetype_kz, character.archetype_ru,
      character.bio_kz, character.bio_ru, JSON.stringify(character.quotes), JSON.stringify(character.relations));
  }
}

function writeAiDocuments(db: DatabaseSync, now: string) {
  const save = db.prepare(`
    INSERT INTO ai_documents (id, title, author, work_id, doc_type, verified_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, author = excluded.author, verified_by = excluded.verified_by
  `);
  for (const document of SEED_AI_DOCUMENTS) {
    save.run(document.id, document.title, document.author, document.work_id || null, document.doc_type, document.verified_by, now);
  }
  writeAiChunks(db, SEED_AI_CHUNKS);
}

function refreshLessonContent(db: DatabaseSync) {
  const readVersion = db.prepare("PRAGMA user_version");
  if (Number(readVersion.get()?.user_version) >= lessonContentVersion) return;

  db.exec("BEGIN IMMEDIATE;");
  try {
    if (Number(readVersion.get()?.user_version) < lessonContentVersion) {
      writeLessons(db);

      const workIds = new Set(SEED_LESSONS.map((lesson) => lesson.work_id));
      const updateWork = db.prepare(`
        UPDATE works SET history_json = ?, summary_json = ?, analysis_json = ?, chapters_json = ?,
          glossary_json = ?, goso_goals_json = ?, is_full_mvp = ? WHERE id = ?
      `);
      for (const work of SEED_WORKS) {
        if (!workIds.has(work.id)) continue;
        updateWork.run(JSON.stringify(work.history), JSON.stringify(work.summary), JSON.stringify(work.analysis),
          JSON.stringify(work.chapters), JSON.stringify(work.glossary), JSON.stringify(work.goso_goals),
          work.is_full_mvp ? 1 : 0, work.id);
      }

      writeCharacters(db);
      writeLessonQuizzes(db);
      writeAiDocuments(db, new Date().toISOString());

      const hall = SEED_MUSEUM_ROOMS.find((room) => room.id === "room-abai-zholy");
      if (hall) {
        db.prepare("UPDATE museum_rooms SET subtitle_kz = ?, subtitle_ru = ? WHERE id = ?")
          .run(hall.subtitle_kz, hall.subtitle_ru, hall.id);
      }
      const updateExhibit = db.prepare(`
        UPDATE exhibits SET title_kz = ?, title_ru = ?, year_label = ?, description_kz = ?, description_ru = ?,
          transcript_kz = NULL, transcript_ru = NULL, fact_type = ? WHERE id = ?
      `);
      for (const exhibit of SEED_EXHIBITS) {
        if (exhibit.id !== "ex-abai-manuscript-1942" && exhibit.id !== "ex-chingistau-field-map") continue;
        updateExhibit.run(exhibit.title_kz, exhibit.title_ru, exhibit.year_label, exhibit.description_kz,
          exhibit.description_ru, exhibit.fact_type, exhibit.id);
      }

      const user = db.prepare("SELECT bookmarks_json FROM users WHERE id = ?").get(DEMO_ACCOUNT_IDS.student);
      if (user) {
        const bookmarks = JSON.parse(String(user.bookmarks_json)) as { id: string }[];
        const updated = bookmarks.map((bookmark) => demoReadingBookmarks.find((sample) => sample.id === bookmark.id) ?? bookmark);
        db.prepare("UPDATE users SET bookmarks_json = ? WHERE id = ?").run(JSON.stringify(updated), DEMO_ACCOUNT_IDS.student);
      }
      db.prepare("UPDATE qr_codes SET label_ru = ? WHERE id = ?")
        .run("Зал 3: 3D-экспозиция «Путь Абая» и модель рукописи", "qr-hall-abai");

      db.exec(`PRAGMA user_version = ${lessonContentVersion};`);
    }
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

function seedDatabase(db: DatabaseSync) {
  const now = new Date().toISOString();
  db.exec("BEGIN TRANSACTION;");
  try {
    // 1. Roles
    const insRole = db.prepare(
      "INSERT INTO roles (id, code, title_kz, title_ru, permissions_json) VALUES (?, ?, ?, ?, ?)"
    );
    insRole.run(1, "student", "Оқушы / Студент", "Учащийся / Студент", JSON.stringify(["read", "submit", "ai_chat"]));
    insRole.run(2, "teacher", "Оқытушы / Мұғалім", "Преподаватель", JSON.stringify(["read", "manage_lessons", "grade", "qr", "export_xlsx"]));
    insRole.run(3, "admin", "Әкімші / Модератор", "Администратор", JSON.stringify(["all", "cms", "rbac", "rag_index", "audit"]));

    // 2. Users
    const passHash = crypto.randomBytes(32).toString("hex");
    const insUser = db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role_id, xp, level, is_verified, group_id, bookmarks_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insUser.run(
      DEMO_ACCOUNT_IDS.student,
      "student@demo.invalid",
      passHash,
      "Айзере Серікқызы",
      1,
      340,
      "Әдебиет зерттеушісі",
      1,
      "group-11a",
      JSON.stringify(demoReadingBookmarks),
      now
    );
    insUser.run("user-student-2", "student-2@demo.invalid", passHash, "Ерасыл Болатұлы", 1, 620, "Абайтанушы", 1, "group-11a", "[]", now);
    insUser.run("user-student-3", "student-3@demo.invalid", passHash, "Дана Нұрланқызы", 1, 145, "Жас оқырман", 1, "group-7b", "[]", now);
    insUser.run(DEMO_ACCOUNT_IDS.teacher, "teacher@demo.invalid", passHash, "Гүлнәр Қасымқызы (Ф.ғ.м.)", 2, 950, "Абайтанушы", 1, null, "[]", now);
    insUser.run("user-teacher-pending", "teacher-pending@demo.invalid", passHash, "Марат Әлімжанұлы (Жаңа мұғалім)", 2, 0, "Жас оқырман", 0, null, "[]", now);
    insUser.run(DEMO_ACCOUNT_IDS.admin, "admin@demo.invalid", passHash, "Әкімшілік • Ғылыми кеңес", 3, 1200, "Абайтанушы", 1, null, "[]", now);

    // 3. Groups
    const insGroup = db.prepare(
      "INSERT INTO groups (id, name, grade, teacher_id, invite_code, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insGroup.run("group-11a", "11 «А» қоғамдық-гуманитарлық сыныбы", 11, "user-teacher-demo", "ABAI-11A", now);
    insGroup.run("group-7b", "7 «Б» жас зерттеушілер сыныбы", 7, "user-teacher-demo", "KOKS-7B", now);

    // 4. Media registry
    const insMedia = db.prepare(
      "INSERT INTO media (id, type, title, storage_url, subtitles_url, poly_count, size_mb) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insMedia.run("med-hall-1", "model_3d", "Өмірбаян 3D залы (Draco+KTX2)", "/models/room-omirbayan.glb", "/audio/guide-hall1.vtt", 38400, 8.4);
    insMedia.run("med-hall-3", "model_3d", "Абай жолы 3D залы (Draco+KTX2)", "/models/room-abai-zholy.glb", "/audio/guide-hall3.vtt", 44200, 11.2);
    insMedia.run("med-world-aul", "model_3d", "ХІХ ғ. Жидебай ауылы (Baked Lightmap)", "/models/world-zhidebai.glb", "/audio/world-narrator.vtt", 52000, 16.8);

    // 5. Works
    const insWork = db.prepare(
      `INSERT INTO works (id, slug, title_kz, title_ru, genre_kz, genre_ru, year_written, grade, is_full_mvp, goso_goals_json, history_json, summary_json, analysis_json, chapters_json, glossary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const w of SEED_WORKS) {
      insWork.run(
        w.id,
        w.slug,
        w.title_kz,
        w.title_ru,
        w.genre_kz,
        w.genre_ru,
        w.year_written,
        w.grade,
        w.is_full_mvp ? 1 : 0,
        JSON.stringify(w.goso_goals),
        JSON.stringify(w.history),
        JSON.stringify(w.summary),
        JSON.stringify(w.analysis),
        JSON.stringify(w.chapters),
        JSON.stringify(w.glossary)
      );
    }

    // 6. Characters
    writeCharacters(db);

    // 7. Lessons
    writeLessons(db);

    // 8. Museum rooms & exhibits
    const insRoom = db.prepare(
      `INSERT INTO museum_rooms (id, slug, title_kz, title_ru, subtitle_kz, subtitle_ru, scene_url, has_full_3d, order_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of SEED_MUSEUM_ROOMS) {
      insRoom.run(
        r.id,
        r.slug,
        r.title_kz,
        r.title_ru,
        r.subtitle_kz,
        r.subtitle_ru,
        r.scene_url,
        r.has_full_3d ? 1 : 0,
        r.order_index
      );
    }

    const insEx = db.prepare(
      `INSERT INTO exhibits (id, room_id, title_kz, title_ru, year_label, description_kz, description_ru, transcript_kz, transcript_ru, fact_type, media_id, audio_url, coords_3d)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ex of SEED_EXHIBITS) {
      insEx.run(
        ex.id,
        ex.room_id,
        ex.title_kz,
        ex.title_ru,
        ex.year_label,
        ex.description_kz,
        ex.description_ru,
        ex.transcript_kz || null,
        ex.transcript_ru || null,
        ex.fact_type,
        null,
        null,
        JSON.stringify({ coords: ex.coords_3d, shape: ex.artifactShape || "manuscript" })
      );
    }

    // 9. Map locations & routes
    const insLoc = db.prepare(
      `INSERT INTO locations (id, type, period, lat, lng, title_kz, title_ru, description_kz, description_ru, quote_kz, quote_ru, work_id, media_id, before_after_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const loc of SEED_LOCATIONS) {
      insLoc.run(
        loc.id,
        loc.type,
        loc.period,
        loc.lat,
        loc.lng,
        loc.title_kz,
        loc.title_ru,
        loc.description_kz,
        loc.description_ru,
        loc.quote_kz || null,
        loc.quote_ru || null,
        loc.work_id || null,
        null,
        JSON.stringify(loc.before_after)
      );
    }

    const insRoute = db.prepare(
      `INSERT INTO location_routes (id, title_kz, title_ru, period, route_type, work_id, coordinates_geojson)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const rt of SEED_ROUTES) {
      insRoute.run(
        rt.id,
        rt.title_kz,
        rt.title_ru,
        rt.period,
        rt.route_type,
        rt.work_id || null,
        JSON.stringify({
          coordinates: rt.coordinates,
          waypoints_kz: rt.waypoints_kz,
          waypoints_ru: rt.waypoints_ru
        })
      );
    }

    // 10. Quizzes & Questions
    writeLessonQuizzes(db);

    // 11. Achievements & User Achievements
    const insAch = db.prepare(
      "INSERT INTO achievements (id, code, title_kz, title_ru, description_kz, description_ru, icon_url, xp_reward) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    insAch.run("ach-zhidebai", "ZHIDEBAI_EXPLORER", "Жидебай саяхатшысы", "Исследователь Жидебая", "ХІХ ғасырдағы ауыл квестін толық аяқтағаны үшін", "За полное прохождение иммерсивного квеста в Ауле XIX века", "compass", 100);
    insAch.run("ach-manuscript", "ARCHIVE_KEEPER", "Қолжазба шырақшысы", "Хранитель рукописей", "3D-мұражайдағы түпнұсқа қолжазбаларды зерттегені үшін", "За изучение подлинных рукописей в виртуальном 3D-музее", "scroll", 80);
    insAch.run("ach-polymath", "MASTER_8_MECHANICS", "Сегіз қырлы зерттеуші", "Мастер 8 тренажёров", "Барлық 8 интерактивті тапсырма түрін орындағаны үшін", "За успешное выполнение всех 8 механик заданий", "award", 150);

    const insUserAch = db.prepare(
      "INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, ?, ?)"
    );
    insUserAch.run("user-student-demo", "ach-manuscript", now);
    insUserAch.run("user-student-2", "ach-zhidebai", now);
    insUserAch.run("user-student-2", "ach-polymath", now);

    // 12. Sample Submissions & Progress (so Teacher Heatmap & Essay Review are populated immediately)
    const insSub = db.prepare(
      `INSERT INTO submissions (id, user_id, quiz_id, score, max_score, answers_json, paste_detected, paste_count, ai_feedback, teacher_feedback, teacher_grade, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insSub.run(
      "sub-seed-1",
      "user-student-demo",
      "quiz-master-8types",
      78,
      100,
      JSON.stringify({
        essayText:
          "Жас Абай Семей медресесінен оралғанда әжесі Зеренің ертегілері мен мейірімін бойына сіңірді. Алайда Қодар мен Қамқаның жазықсыз жазалануын көріп, әкесі Құнанбайдың қатал билік жолынан біржола бас тартты. Абай халықты тек білім мен әділет құтқаратынын түсінді.",
        wrongTopics: ["«Абай жолы» 1-кітабының композициялық реті"]
      }),
      0,
      0,
      "AI Емтихан талдауы: Құрылымы жүйелі (тезис → Қодар-Қамқа дәлелі → қорытынды). Аргументация 9/10. Ұсыныс: Бөжеймен жер дауын қосымша дәйек ретінде атап өтуге болады.",
      null,
      null,
      now
    );
    insSub.run(
      "sub-seed-2",
      "user-student-2",
      "quiz-master-8types",
      94,
      100,
      JSON.stringify({
        essayText:
          "Құнанбай ескі дала билігін күшпен ұстап тұрғысы келсе, Абай Зере мен Ұлжанның аналық мектебінен және Тоғжанға деген мөлдір сезімнен гуманистік бағыт тапты.",
        wrongTopics: []
      }),
      1,
      2,
      "AI Емтихан талдауы: Мазмұны жақсы, бірақ мәтінді буферден көшіріп қою (onPaste: 2 рет) тіркелді — мұғалімнің мұқият тексеруі ұсынылады.",
      "Жақсы талдау, бірақ өз сөзіңмен жазуға дағдылан!",
      88,
      now
    );
    insSub.run(
      "sub-seed-3",
      "user-student-3",
      "quiz-jury-live",
      50,
      100,
      JSON.stringify({
        wrongTopics: ["Тарихи дерек пен көркемдік шындық"]
      }),
      0,
      0,
      null,
      null,
      null,
      now
    );

    const insProg = db.prepare(
      "INSERT INTO progress (id, user_id, lesson_id, status, percent, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insProg.run("prog-1", "user-student-demo", "lesson-abai-book1", "in_progress", 75, now);
    insProg.run("prog-2", "user-student-demo", "lesson-kokserek", "completed", 100, now);

    // 13. Pre-seeded QR codes (including JURY2026 for live defense!)
    const insQr = db.prepare(
      `INSERT INTO qr_codes (id, code, creator_id, label_kz, label_ru, entity_type, target_url, scans_count, unique_visitors, scan_events_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insQr.run(
      "qr-jury-defense",
      "JURY2026",
      "user-teacher-demo",
      "Қорғау интерактиві: Жюриге арналған QR-блиц тренажёр",
      "Интерактив защиты: Экспресс-тренажёр для членов жюри",
      "quiz",
      juryQuizHref,
      14,
      11,
      JSON.stringify([
        { at: "09:40", ua: "iOS Smartphone" },
        { at: "09:45", ua: "Android Chrome" },
        { at: "10:02", ua: "School Interactive Board" }
      ]),
      now
    );
    insQr.run(
      "qr-hall-abai",
      "MUSEUM3D",
      "user-teacher-demo",
      "3-зал: «Абай жолы» 3D-экспозициясы мен қолжазба",
      "Зал 3: 3D-экспозиция «Путь Абая» и модель рукописи",
      "museum",
      "/museum?room=abai-zholy-hall",
      29,
      22,
      JSON.stringify([{ at: "09:15", ua: "Classroom Tablet" }]),
      now
    );
    insQr.run(
      "qr-world-zhidebai",
      "ZHIDEBAI",
      "user-teacher-demo",
      "Шығарма әлеміне саяхат: ХІХ ғасырдағы Жидебай ауылы",
      "Путешествие внутрь романа: Аул XIX века (Жидебай)",
      "world",
      "/world",
      19,
      16,
      JSON.stringify([{ at: "09:30", ua: "Desktop Chrome" }]),
      now
    );

    // 14. RAG Documents & Vectorized Chunks (1536 dims + normalized FTS keywords)
    writeAiDocuments(db, now);

    // 15. Academic Audit Logs
    const insAudit = db.prepare(
      "INSERT INTO audit_logs (id, user_id, actor_name, action, entity_ref, verified_academic, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insAudit.run(
      "aud-1",
      "user-admin-demo",
      "Ф.ғ.д. сараптама комиссиясы",
      "«Абай жолы» 1-кітап мәтіндері мен З. Қабдолов монографиясының RAG-индексациясы расталды",
      "ai_documents:doc-abai-zholy-v1",
      1,
      now
    );
    insAudit.run(
      "aud-2",
      "user-teacher-demo",
      "Гүлнәр Қасымқызы (Ф.ғ.м.)",
      "15 географиялық және көркемдік локация координаттары тексерілді",
      "locations:15_points",
      1,
      now
    );

    db.exec(`PRAGMA user_version = ${lessonContentVersion};`);
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (!global.__auezovSqliteDb) {
    global.__auezovSqliteDb = initSqliteDatabase();
  }
  return global.__auezovSqliteDb;
}

export function addUserXp(userId: string, deltaXp: number) {
  const db = getDb();
  const row = db
    .prepare("SELECT xp FROM users WHERE id = ?")
    .get(userId) as { xp: number } | undefined;
  if (!row) return;
  const newXp = Number(row.xp) + deltaXp;
  const lvl = computeLevelFromXp(newXp);
  db.prepare("UPDATE users SET xp = ?, level = ? WHERE id = ?").run(
    newXp,
    lvl.kz,
    userId
  );
}

export function logAuditAction(
  userId: string | null,
  actorName: string,
  action: string,
  entityRef: string,
  verifiedAcademic = true
) {
  const db = getDb();
  db.prepare(
    "INSERT INTO audit_logs (id, user_id, actor_name, action, entity_ref, verified_academic, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    `aud-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    actorName,
    action,
    entityRef,
    verifiedAcademic ? 1 : 0,
    new Date().toISOString()
  );
}
