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

-- Visitor records: everyone who loads the site (from the browser's presence heartbeat). Kept until deleted in the console.
CREATE TABLE IF NOT EXISTS visitors (
  id            TEXT PRIMARY KEY,               -- random id stored in the visitor's browser
  first_seen    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen     TIMESTAMPTZ NOT NULL DEFAULT now(),
  visits        INTEGER NOT NULL DEFAULT 1,
  page_views    INTEGER NOT NULL DEFAULT 0,
  ip            TEXT,
  country       TEXT,
  country_code  TEXT,
  region        TEXT,
  city          TEXT,
  postal        TEXT,
  lat           DOUBLE PRECISION,
  lon           DOUBLE PRECISION,
  device        TEXT,
  browser       TEXT,
  os            TEXT,
  screen        TEXT,
  language      TEXT,
  timezone      TEXT,
  user_agent    TEXT,
  attribution   JSONB,
  landing       TEXT
);
CREATE INDEX IF NOT EXISTS visitors_last_seen_idx ON visitors (last_seen DESC);

CREATE TABLE IF NOT EXISTS visitor_pageviews (
  id          BIGSERIAL PRIMARY KEY,
  visitor_id  TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  path        TEXT NOT NULL,
  title       TEXT,
  ip          TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visitor_pageviews_visitor_idx ON visitor_pageviews (visitor_id, id);

ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS visitor_id TEXT;
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS ip TEXT;
CREATE INDEX IF NOT EXISTS chat_sessions_visitor_idx ON chat_sessions (visitor_id);

-- Engagement: active time and scroll depth per page view, total engaged time per visitor, and on-site actions.
ALTER TABLE visitor_pageviews ADD COLUMN IF NOT EXISTS duration_sec INTEGER NOT NULL DEFAULT 0;
ALTER TABLE visitor_pageviews ADD COLUMN IF NOT EXISTS max_scroll  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE visitors          ADD COLUMN IF NOT EXISTS engaged_sec INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS visitor_pageviews_created_idx ON visitor_pageviews (created_at);

CREATE TABLE IF NOT EXISTS visitor_events (
  id          BIGSERIAL PRIMARY KEY,
  visitor_id  TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  event       TEXT NOT NULL,
  path        TEXT,
  params      JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visitor_events_visitor_idx ON visitor_events (visitor_id, id);
CREATE INDEX IF NOT EXISTS visitor_events_created_idx ON visitor_events (created_at);

-- Which visitor sent a quote request (for the console's visitor journey).
ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS visitor_id TEXT;

-- Chat contact capture: phone number, and how many times the AI has asked for contact details.
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS visitor_phone TEXT;
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS contact_asked INTEGER NOT NULL DEFAULT 0;
