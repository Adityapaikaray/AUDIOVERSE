CREATE TABLE IF NOT EXISTS user_provider_preferences (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  default_provider text,
  provider_priority_json text NOT NULL DEFAULT '["gemini","openai","elevenlabs"]',
  feature_preferences_json text NOT NULL DEFAULT '{}',
  updated_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT user_provider_preferences_user_unique UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS byok_usage_events (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  model text NOT NULL DEFAULT '',
  capability text NOT NULL,
  status text NOT NULL DEFAULT 'success',
  error_code text NOT NULL DEFAULT '',
  character_count integer NOT NULL DEFAULT 0,
  duration_sec real NOT NULL DEFAULT 0,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  total_tokens integer NOT NULL DEFAULT 0,
  language text NOT NULL DEFAULT '',
  metadata_json text NOT NULL DEFAULT '{}',
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS byok_usage_events_user_created_idx
  ON byok_usage_events (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS byok_usage_events_user_provider_idx
  ON byok_usage_events (user_id, provider, capability);
