-- ============================================================================
-- ӘУЕЗОВ ӘЛЕМІ / AUEZOV WORLD — PostgreSQL 16 + pgvector Production Schema
-- Все 22 таблицы из раздела 7.2 ТЗ + гибридный индекс (HNSW vector + GIN FTS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) UNIQUE NOT NULL CHECK (code IN ('student', 'teacher', 'admin')),
  title_kz VARCHAR(120) NOT NULL,
  title_ru VARCHAR(120) NOT NULL,
  permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  xp INTEGER NOT NULL DEFAULT 0,
  level VARCHAR(80) NOT NULL DEFAULT 'Жас оқырман',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  group_id VARCHAR(64),
  bookmarks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS groups (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  grade INTEGER NOT NULL DEFAULT 11,
  teacher_id VARCHAR(64) NOT NULL REFERENCES users(id),
  invite_code VARCHAR(32) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media (
  id VARCHAR(64) PRIMARY KEY,
  type VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  storage_url TEXT NOT NULL,
  subtitles_url TEXT,
  poly_count INTEGER DEFAULT 0,
  size_mb NUMERIC(6,2) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS works (
  id VARCHAR(64) PRIMARY KEY,
  slug VARCHAR(96) UNIQUE NOT NULL,
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  genre_kz VARCHAR(120) NOT NULL,
  genre_ru VARCHAR(120) NOT NULL,
  year_written VARCHAR(64) NOT NULL,
  grade INTEGER NOT NULL,
  is_full_mvp BOOLEAN NOT NULL DEFAULT FALSE,
  goso_goals_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  history_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  analysis_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  chapters_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  glossary_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS characters (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  name_kz VARCHAR(160) NOT NULL,
  name_ru VARCHAR(160) NOT NULL,
  archetype_kz VARCHAR(160) NOT NULL,
  archetype_ru VARCHAR(160) NOT NULL,
  bio_kz TEXT NOT NULL,
  bio_ru TEXT NOT NULL,
  quotes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  relations_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS lessons (
  id VARCHAR(64) PRIMARY KEY,
  slug VARCHAR(96) UNIQUE NOT NULL,
  work_id VARCHAR(64) NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  author_id VARCHAR(64) REFERENCES users(id),
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  grade INTEGER NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 45,
  deadline TIMESTAMPTZ,
  stages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS museum_rooms (
  id VARCHAR(64) PRIMARY KEY,
  slug VARCHAR(96) UNIQUE NOT NULL,
  title_kz VARCHAR(160) NOT NULL,
  title_ru VARCHAR(160) NOT NULL,
  subtitle_kz TEXT NOT NULL,
  subtitle_ru TEXT NOT NULL,
  scene_url TEXT,
  has_full_3d BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS exhibits (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL REFERENCES museum_rooms(id) ON DELETE CASCADE,
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  year_label VARCHAR(64) NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  transcript_kz TEXT,
  transcript_ru TEXT,
  fact_type VARCHAR(32) NOT NULL DEFAULT 'historical',
  media_id VARCHAR(64) REFERENCES media(id),
  audio_url TEXT,
  coords_3d JSONB NOT NULL DEFAULT '[0, 1.2, 0]'::jsonb
);

CREATE TABLE IF NOT EXISTS locations (
  id VARCHAR(64) PRIMARY KEY,
  type VARCHAR(32) NOT NULL CHECK (type IN ('biographical', 'literary')),
  period VARCHAR(64) NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  quote_kz TEXT,
  quote_ru TEXT,
  work_id VARCHAR(64) REFERENCES works(id),
  media_id VARCHAR(64) REFERENCES media(id),
  before_after_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS location_routes (
  id VARCHAR(64) PRIMARY KEY,
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  period VARCHAR(80) NOT NULL,
  route_type VARCHAR(32) NOT NULL,
  work_id VARCHAR(64) REFERENCES works(id),
  coordinates_geojson JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS quizzes (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title_kz VARCHAR(255) NOT NULL,
  title_ru VARCHAR(255) NOT NULL,
  type VARCHAR(40) NOT NULL,
  time_limit INTEGER NOT NULL DEFAULT 600,
  xp_reward INTEGER NOT NULL DEFAULT 50
);

CREATE TABLE IF NOT EXISTS questions (
  id VARCHAR(64) PRIMARY KEY,
  quiz_id VARCHAR(64) NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_type VARCHAR(40) NOT NULL,
  topic_tag VARCHAR(120) NOT NULL,
  payload_json JSONB NOT NULL,
  correct_answer_hash TEXT NOT NULL,
  explanation_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS submissions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  quiz_id VARCHAR(64) NOT NULL REFERENCES quizzes(id),
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 100,
  answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  paste_detected BOOLEAN NOT NULL DEFAULT FALSE,
  paste_count INTEGER NOT NULL DEFAULT 0,
  ai_feedback TEXT,
  teacher_feedback TEXT,
  teacher_grade INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progress (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  lesson_id VARCHAR(64) NOT NULL REFERENCES lessons(id),
  status VARCHAR(32) NOT NULL DEFAULT 'in_progress',
  percent INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) UNIQUE NOT NULL,
  title_kz VARCHAR(160) NOT NULL,
  title_ru VARCHAR(160) NOT NULL,
  description_kz TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  icon_url VARCHAR(120) NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id VARCHAR(64) NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS qr_codes (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(32) UNIQUE NOT NULL,
  creator_id VARCHAR(64) NOT NULL REFERENCES users(id),
  label_kz VARCHAR(255) NOT NULL,
  label_ru VARCHAR(255) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  target_url TEXT NOT NULL,
  scans_count INTEGER NOT NULL DEFAULT 0,
  unique_visitors INTEGER NOT NULL DEFAULT 0,
  scan_events_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_documents (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255) NOT NULL,
  work_id VARCHAR(64) REFERENCES works(id),
  doc_type VARCHAR(64) NOT NULL,
  verified_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_chunks (
  id VARCHAR(64) PRIMARY KEY,
  document_id VARCHAR(64) NOT NULL REFERENCES ai_documents(id) ON DELETE CASCADE,
  content_kz TEXT NOT NULL,
  content_ru TEXT NOT NULL,
  chapter_ref VARCHAR(255) NOT NULL,
  page_ref VARCHAR(64) NOT NULL,
  target_url TEXT NOT NULL,
  embedding vector(1536),
  fts_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(content_kz, '') || ' ' || coalesce(content_ru, '') || ' ' || coalesce(chapter_ref, ''))
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_ai_chunks_fts ON ai_chunks USING GIN (fts_vector);
CREATE INDEX IF NOT EXISTS idx_ai_chunks_embedding ON ai_chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS chat_history (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id),
  mode VARCHAR(32) NOT NULL,
  messages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id),
  actor_name VARCHAR(160) NOT NULL,
  action VARCHAR(255) NOT NULL,
  entity_ref VARCHAR(160) NOT NULL,
  verified_academic BOOLEAN NOT NULL DEFAULT TRUE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
