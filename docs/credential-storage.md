# User Credential Storage & Envelope Encryption

AUDIOVERSE AI stores every user's external AI provider API keys (**Google Gemini**, **OpenAI**, **ElevenLabs**) encrypted at rest in PostgreSQL (`user_provider_connections` and legacy `user_ai_connections`). **Plaintext keys are never written to PostgreSQL, returned in list endpoints, or printed in server logs.**

---

## 1. Encryption Modes (`ENCRYPTION_PROVIDER`)

### A. Zero-Cost Envelope v3 (Default Self-Hosted / Standard Env)
When `ENCRYPTION_PROVIDER=auto` (without KMS variables) or `ENCRYPTION_PROVIDER=env`:
- Uses **HKDF-SHA256** (`crypto.hkdfSync`) with a per-secret random 32-byte salt and domain-separated info string (`audioverse-byok:<owner-context>`) to derive a unique 256-bit AES key per saved secret.
- Encrypts with **AES-256-GCM** using a random 12-byte IV and **AAD bound to the owner/provider context** (`provider-credential:<userId>:<provider>`).
- Stores the JSON v3 envelope and `ENCRYPTION_CURRENT_KEY_VERSION` (default `env-v1`) in PostgreSQL.
- **No external KMS charges or GCP IAM setup required.**

### B. Optional Google Cloud KMS Envelope v2
When `ENCRYPTION_PROVIDER=kms` or `ENCRYPTION_PROVIDER=auto` with valid `GOOGLE_CLOUD_PROJECT`, `KMS_LOCATION`, `KMS_KEY_RING`, and `KMS_KEY_NAME`:
- Generates a random 256-bit AES-GCM data key per secret, AAD-binds it to `<owner-context>`, and wraps the data key via Cloud KMS using Cloud Run Application Default Credentials.
- Existing v2 KMS rows and v3 HKDF rows remain readable transparently as long as their key version is available.

---

## 2. Fail-Closed Security Guarantees

If encryption is misconfigured (`ENCRYPTION_KEY_MISSING`, `ENCRYPTION_KEY_TOO_SHORT`, or `KMS_CONFIG_MISSING` when `kms` is forced):
- Credential save/rotate endpoints fail closed with HTTP `503` and an actionable error code.
- Plaintext fallback storage is strictly prohibited.
- `ENCRYPTION_MASTER_KEY` must be **at least 32 characters**.

---

## 3. Zero-Downtime Key Rotation

1. Generate a new 32+ byte secret and set:
   - `ENCRYPTION_CURRENT_KEY_VERSION="env-v2"`
   - `ENCRYPTION_MASTER_KEY="<NEW_SECRET>"`
   - `ENCRYPTION_PREVIOUS_KEYS="env-v1:<OLD_SECRET>"`
2. Restart the server. All existing `env-v1` keys decrypt transparently while new saves use `env-v2`.
3. In **Settings → AI Connections & Routing** (or via `POST /api/connections/providers/rotate`), authenticated users can re-encrypt older rows to the active key version in one click.

---

## 4. Upstream Revocation / Failure Handling

If an upstream AI call returns HTTP `401` or `403`, AUDIOVERSE automatically transitions that provider's `connection_status` to `'attention'` and surfaces a clear reconnect prompt in the UI without falling back to any other key.
