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
import {
  buildDeterministicEmbedding1536,
  computeLevelFromXp,
  tokenizeNormalized
} from "./vector-math";

declare global {
  // eslint-disable-next-line no-var
  var __auezovSqliteDb: DatabaseSync | undefined;
}

function initSqliteDatabase(): DatabaseSync {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "auezov_world.sqlite");
  const db = new DatabaseSync(dbPath);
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
  }

  db.prepare(
    `INSERT INTO qr_codes (id, code, creator_id, label_kz, label_ru, entity_type, target_url, created_at)
     SELECT ?, ?, users.id, ?, ?, ?, ?, ? FROM users WHERE users.id = 'user-teacher-demo'
     ON CONFLICT(code) DO NOTHING`
  ).run(audienceQr.id, audienceQr.code, audienceQr.label_kz, audienceQr.label_ru,
    audienceQr.entity_type, audienceQr.target_url, new Date().toISOString());

  return db;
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
      JSON.stringify([
        {
          id: "bm-1",
          type: "quote",
          title: "«Абай жолы», І тарау («Қайтқанда»)",
          text: "«Үш күндік жолдың бүгінгі, соңғы күніне шәкірт бала барын салды.»",
          url: "/library/abai-zholy?page=1"
        },
        {
          id: "bm-2",
          type: "exhibit",
          title: "«Абай» романы 1-кітабының түпнұсқа қолжазбасы (1942)",
          text: "3-зал. Абай жолы экспозициясы",
          url: "/museum?room=abai-zholy-hall"
        }
      ]),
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
    const insChar = db.prepare(
      `INSERT INTO characters (id, work_id, name_kz, name_ru, archetype_kz, archetype_ru, bio_kz, bio_ru, quotes_json, relations_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of SEED_CHARACTERS) {
      insChar.run(
        c.id,
        c.work_id,
        c.name_kz,
        c.name_ru,
        c.archetype_kz,
        c.archetype_ru,
        c.bio_kz,
        c.bio_ru,
        JSON.stringify(c.quotes),
        JSON.stringify(c.relations)
      );
    }

    // 7. Lessons
    const insLesson = db.prepare(
      `INSERT INTO lessons (id, slug, work_id, author_id, title_kz, title_ru, grade, duration_min, deadline, stages_json, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const l of SEED_LESSONS) {
      insLesson.run(
        l.id,
        l.slug,
        l.work_id,
        l.author_id,
        l.title_kz,
        l.title_ru,
        l.grade,
        l.duration_min,
        l.deadline || null,
        JSON.stringify(l.stages),
        l.is_published ? 1 : 0
      );
    }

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
    const insQuiz = db.prepare(
      "INSERT INTO quizzes (id, lesson_id, title_kz, title_ru, type, time_limit, xp_reward) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const qz of SEED_QUIZZES) {
      insQuiz.run(qz.id, qz.lesson_id, qz.title_kz, qz.title_ru, qz.type, qz.time_limit, qz.xp_reward);
    }

    const insQuestion = db.prepare(
      "INSERT INTO questions (id, quiz_id, question_type, topic_tag, payload_json, correct_answer_hash, explanation_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const q of SEED_QUESTIONS) {
      insQuestion.run(
        q.id,
        q.quiz_id,
        q.question_type,
        q.topic_tag,
        JSON.stringify(q.payload),
        hashAnswerKey(q.correctAnswer),
        JSON.stringify({
          ...q.explanation,
          __canonicalAnswer: q.correctAnswer
        })
      );
    }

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
      "Зал 3: 3D-экспозиция «Путь Абая» и автограф 1942 г.",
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
    const insDoc = db.prepare(
      "INSERT INTO ai_documents (id, title, author, work_id, doc_type, verified_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const d of SEED_AI_DOCUMENTS) {
      insDoc.run(d.id, d.title, d.author, d.work_id || null, d.doc_type, d.verified_by, now);
    }

    const insChunk = db.prepare(
      `INSERT INTO ai_chunks (id, document_id, content_kz, content_ru, chapter_ref, page_ref, target_url, embedding_json, keywords_norm)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ch of SEED_AI_CHUNKS) {
      const combinedText = `${ch.content_kz} ${ch.content_ru} ${ch.chapter_ref} ${ch.keywords.join(" ")}`;
      const vec1536 = buildDeterministicEmbedding1536(combinedText, 1536);
      const normTokens = Array.from(new Set(tokenizeNormalized(combinedText))).join(" ");
      insChunk.run(
        ch.id,
        ch.document_id,
        ch.content_kz,
        ch.content_ru,
        ch.chapter_ref,
        ch.page_ref,
        ch.target_url,
        JSON.stringify(vec1536),
        normTokens
      );
    }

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
