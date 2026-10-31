-- Minerva basic persistence
-- Run once: psql -d minerva -f schema.sql

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sentences (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  chapter TEXT,
  position INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sentences_course ON sentences(course_id);

-- Simple progress placeholder (no spaced-repetition math yet)
CREATE TABLE IF NOT EXISTS progress (
  course_id TEXT PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
  current_index INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
