# AUDIOVERSE AI — Strict BYOK Architecture

AUDIOVERSE AI operates exclusively as a **customer-owned Bring Your Own Key (BYOK)** AI audio studio. Every external AI generation, transcription, translation, SFX acoustic plan, and script assistant call runs directly against the signed-in user's encrypted API key.

---

## 1. Zero Platform Fallbacks

- No server-side `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ELEVENLABS_API_KEY` is read or used for AI runtime endpoints.
- There is no `"managed"` AI execution mode.
- If a user triggers an AI capability without a connected, valid key, the backend returns HTTP `403` (`CONNECTION_REQUIRED` or `CONNECTION_NEEDS_ATTENTION`) with deep-link guidance to **Settings → AI Connections & Routing**.

---

## 2. Verified Capability Matrix (`src/server/provider-registry.ts`)

| Capability | Google Gemini | OpenAI | ElevenLabs |
| :--- | :---: | :---: | :---: |
| Single-Speaker TTS (`tts`) | Supported | Supported | Supported |
| Multi-Speaker Dialogue (`dialogue`) | Supported | Unsupported | Unsupported |
| Voice Design (`voice_design`) | Supported | Unsupported | Unsupported |
| Sound Effects Recipe (`sfx`) | Supported | Supported | Unsupported |
| Audio Transcription (`transcription`) | Supported | Supported | Unsupported |
| Localization & Dubbing (`translation`) | Supported | Supported | Unsupported |
| Creative Scriptwriter (`creative_script`) | Supported | Supported | Unsupported |
| Script & Phonetic Assistant (`script_prepare`) | Supported | Supported | Unsupported |
| Voice Cloning / Speech-to-Speech / Generative Music | Local DSP / Unsupported | Local DSP / Unsupported | Unsupported |

**Client-side Web Audio DSP features** (Audio Editor, Speech Enhancer, Noise Remover, Voice Changer, Voice Isolator, Audio Merger, Audio Converter, Acoustic Stems Music Synthesizer) execute locally in the browser at zero API cost and can save masters to the user's cloud library (`POST /api/generations/save-audio`).

---

## 3. Deterministic 5-Step Routing (`src/server/provider-router.ts`)

1. **Explicit request override (`provider` / `model`)**: Validates support and key status strictly. **Never silently switches to another provider** if the chosen provider fails, needs attention, or lacks capability support.
2. **Per-feature override (`featurePreferences[capability]`)**: Checked when no explicit provider is passed.
3. **Workspace default (`defaultProvider`)**: Used if connected and compatible with the requested capability.
4. **Workspace priority (`providerPriority`)**: Ordered fallback list evaluated among connected, healthy, compatible providers.
5. **Fail closed**: If no compatible connected key exists (including legacy encrypted Gemini keys), returns `403 CONNECTION_REQUIRED` or `403 CONNECTION_NEEDS_ATTENTION`.

---

## 4. Real Database Telemetry (`byok_usage_events`)

Every BYOK call records an entry in PostgreSQL `byok_usage_events` (`provider`, `model`, `capability`, `status`, `error_code`, `character_count`, `duration_sec`, `input_tokens`, `output_tokens`, `total_tokens`, `language`, `created_at`).
- Characters across all Indian and global scripts are counted accurately via `Intl.Segmenter(..., { granularity: 'grapheme' })`.
- Queryable via `GET /api/usage/byok?timeframe=7d|30d|90d|12m&provider=...&capability=...` and visualized in `<ByokUsageDashboard />`.

---

## 5. Non-Destructive Schema Retention

Legacy PostgreSQL columns/tables (`users.credits_balance` and `credit_transactions`) remain intact in `src/db/schema.ts` and the database to preserve historical data without destructive migrations, while all active runtime credit charges, welcome bonuses, `402` walls, and UI credit displays have been completely removed. `/api/admin/credits` returns `410 Gone`.
