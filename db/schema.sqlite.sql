-- ============================================================================
-- ӘУЕЗОВ ӘЛЕМІ / AUEZOV WORLD — SQLite Zero-Config Schema (node:sqlite)
-- Полное зеркало всех 22 таблиц раздела 7.2 ТЗ для автономной работы и защиты
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  permissions_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  xp INTEGER NOT NULL DEFAULT 0,
  level TEXT NOT NULL DEFAULT 'Жас оқырман',
  is_verified INTEGER NOT NULL DEFAULT 1,
  group_id TEXT,
  bookmarks_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grade INTEGER NOT NULL DEFAULT 11,
  teacher_id TEXT NOT NULL REFERENCES users(id),
  invite_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  storage_url TEXT NOT NULL,
  subtitles_url TEXT,
  poly_count INTEGER DEFAULT 0,
  size_mb REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  genre_kz TEXT NOT NULL,
  genre_ru TEXT NOT NULL,
  year_written TEXT NOT NULL,
  grade INTEGER NOT NULL,
  is_full_mvp INTEGER NOT NULL DEFAULT 0,
  goso_goals_json TEXT NOT NULL DEFAULT '{}',
  history_json TEXT NOT NULL DEFAULT '{}',
  summary_json TEXT NOT NULL DEFAULT '{}',
  analysis_json TEXT NOT NULL DEFAULT '{}',
  chapters_json TEXT NOT NULL DEFAULT '[]',
  glossary_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL REFERENCES works(id),
  name_kz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  archetype_kz TEXT NOT NULL,
  archetype_ru TEXT NOT NULL,
  bio_kz TEXT NOT NULL,
  bio_ru TEXT NOT NULL,
  quotes_json TEXT NOT NULL DEFAULT '[]',
  relations_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  work_id TEXT NOT NULL REFERENCES works(id),
  author_id TEXT REFERENCES users(id),
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  grade INTEGER NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 45,
  deadline TEXT,
  stages_json TEXT NOT NULL DEFAULT '[]',
  is_published INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS museum_rooms (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  subtitle_kz TEXT NOT NULL,
  subtitle_ru TEXT NOT NULL,
  scene_url TEXT,
  has_full_3d INTEGER NOT NULL DEFAULT 0,
  order_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS exhibits (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES museum_rooms(id),
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  year_label TEXT NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  transcript_kz TEXT,
  transcript_ru TEXT,
  fact_type TEXT NOT NULL DEFAULT 'historical',
  media_id TEXT REFERENCES media(id),
  audio_url TEXT,
  coords_3d TEXT NOT NULL DEFAULT '[0, 1.2, 0]'
);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  period TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  quote_kz TEXT,
  quote_ru TEXT,
  work_id TEXT REFERENCES works(id),
  media_id TEXT REFERENCES media(id),
  before_after_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS location_routes (
  id TEXT PRIMARY KEY,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  period TEXT NOT NULL,
  route_type TEXT NOT NULL,
  work_id TEXT REFERENCES works(id),
  coordinates_geojson TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  type TEXT NOT NULL,
  time_limit INTEGER NOT NULL DEFAULT 600,
  xp_reward INTEGER NOT NULL DEFAULT 50
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id),
  question_type TEXT NOT NULL,
  topic_tag TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  correct_answer_hash TEXT NOT NULL,
  explanation_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  quiz_id TEXT NOT NULL REFERENCES quizzes(id),
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 100,
  answers_json TEXT NOT NULL DEFAULT '{}',
  paste_detected INTEGER NOT NULL DEFAULT 0,
  paste_count INTEGER NOT NULL DEFAULT 0,
  ai_feedback TEXT,
  teacher_feedback TEXT,
  teacher_grade INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS progress (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  status TEXT NOT NULL DEFAULT 'in_progress',
  percent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title_kz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  icon_url TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL REFERENCES users(id),
  achievement_id TEXT NOT NULL REFERENCES achievements(id),
  earned_at TEXT NOT NULL,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS qr_codes (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  creator_id TEXT NOT NULL REFERENCES users(id),
  label_kz TEXT NOT NULL,
  label_ru TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  target_url TEXT NOT NULL,
  scans_count INTEGER NOT NULL DEFAULT 0,
  unique_visitors INTEGER NOT NULL DEFAULT 0,
  scan_events_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  work_id TEXT REFERENCES works(id),
  doc_type TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES ai_documents(id),
  content_kz TEXT NOT NULL,
  content_ru TEXT NOT NULL,
  chapter_ref TEXT NOT NULL,
  page_ref TEXT NOT NULL,
  target_url TEXT NOT NULL,
  embedding_json TEXT NOT NULL DEFAULT '[]',
  keywords_norm TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS chat_history (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  mode TEXT NOT NULL,
  messages_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_ref TEXT NOT NULL,
  verified_academic INTEGER NOT NULL DEFAULT 1,
  timestamp TEXT NOT NULL
);
