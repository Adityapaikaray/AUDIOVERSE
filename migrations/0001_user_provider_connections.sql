/Users/adityapaikaray/.zprofile:19: no such file or directory: /opt/homebrew/bin/brew
CREATE TABLE IF NOT EXISTS user_provider_connections (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  encrypted_api_key text NOT NULL,
  encryption_key_version text NOT NULL DEFAULT 'v1',
  key_fingerprint text NOT NULL,
  masked_key text NOT NULL,
  connection_status text NOT NULL DEFAULT 'connected',
  last_validated_at timestamp,
  last_used_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT user_provider_connections_owner_provider_unique UNIQUE (user_id, provider),
  CONSTRAINT user_provider_connections_provider_check CHECK (provider IN ('openai', 'gemini', 'elevenlabs'))
);
CREATE INDEX IF NOT EXISTS user_provider_connections_user_idx ON user_provider_connections(user_id);
