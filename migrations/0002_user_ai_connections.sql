-- Legacy per-user Gemini BYOK connections. Safe to apply when the table is
-- absent; it preserves any existing table and its rows.
CREATE TABLE IF NOT EXISTS user_ai_connections (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  provider text NOT NULL DEFAULT 'gemini',
  connection_type text NOT NULL DEFAULT 'managed',
  encrypted_credentials text NOT NULL DEFAULT '',
  encryption_key_version text NOT NULL DEFAULT 'v1',
  google_account_email text NOT NULL DEFAULT '',
  google_project_id text NOT NULL DEFAULT '',
  credential_status text NOT NULL DEFAULT 'active',
  key_fingerprint text NOT NULL DEFAULT '',
  connected_at timestamp NOT NULL DEFAULT now(),
  last_validated_at timestamp,
  last_used_at timestamp,
  expires_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
