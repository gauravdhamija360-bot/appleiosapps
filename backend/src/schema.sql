-- Schema is idempotent: it runs on every API start.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS agents (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inquiries (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT,
  company    TEXT,
  app_type   TEXT NOT NULL,
  engagement TEXT,
  budget     TEXT,
  timeline   TEXT,
  message    TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'contact_form',
  status     TEXT NOT NULL DEFAULT 'new'
             CHECK (status IN ('new', 'contacted', 'quoted', 'won', 'lost')),
  notes      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inquiries_created_idx ON inquiries (created_at DESC);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_name   TEXT,
  visitor_email  TEXT,
  -- bot: AI assistant answers; waiting: visitor asked for a human; agent: a human has joined
  mode           TEXT NOT NULL DEFAULT 'bot' CHECK (mode IN ('bot', 'waiting', 'agent')),
  status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  agent_id       INTEGER REFERENCES agents(id) ON DELETE SET NULL,
  unread_count   INTEGER NOT NULL DEFAULT 0,
  last_message   TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_sessions_updated_idx ON chat_sessions (updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  sender     TEXT NOT NULL CHECK (sender IN ('visitor', 'agent', 'bot', 'system')),
  agent_name TEXT,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_session_idx ON chat_messages (session_id, id);

-- Where each lead came from (first-touch UTM / referrer), added for marketing analytics.
ALTER TABLE inquiries     ADD COLUMN IF NOT EXISTS attribution JSONB;
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS attribution JSONB;
