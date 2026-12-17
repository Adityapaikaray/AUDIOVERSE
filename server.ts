import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  adminAdjustUserCredits,
  assignGenerationProject,
  createCustomVoiceForUser,
  createGenerationRecord,
  createProjectForUser,
  deductCreditsAtomically,
  deleteCustomVoiceForUser,
  deleteGenerationForUser,
  deleteProjectForUser,
  getAdminOverview,
  getCreditAnalyticsForUser,
  getDashboardData,
  getGenerationsForUser,
  getOrCreateUser,
  getProjectsForUser,
  refundCreditsAtomically,
  toggleFavoriteVoice,
} from './src/db/repository.ts';
import {
  generateCreativeScriptWithGemini,
  generateSfxRecipeWithGemini,
  generateSpeechWithGemini,
  prepareIndianScriptWithGemini,
  transcribeAudioWithGemini,
  translateScriptWithGemini,
} from './src/server/ai-providers.ts';
import { checkRateLimit } from './src/server/rate-limit.ts';
import {
  CREDIT_USAGE_CATEGORIES,
  LANGUAGES,
  SFX_CATEGORIES,
  type CreditAnalyticsRange,
  type SfxCategory,
} from './src/types/studio.ts';

dotenv.config();

const app = express();
app.use(express.json({ limit: '15mb' }));

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_LANGUAGES = new Set(LANGUAGES.map((l) => l.code));
const ALLOWED_PROJECT_CATEGORIES = new Set([
  'Voiceover',
  'Podcast',
  'Sound Design',
  'Narration',
  'Mix',
]);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'audioverse-ai' });
});

async function syncAuthenticatedUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? `${uid}@audioverse.local`;
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  const photoUrl = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;
  return getOrCreateUser({ uid, email, displayName, photoUrl });
}

app.get('/api/studio/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const dashboard = await getDashboardData(user);
    res.json(dashboard);
  } catch (error: unknown) {
    console.error('Bootstrap error:', error);
    const message = error instanceof Error ? error.message : 'Failed to load studio';
    res.status(500).json({ error: message });
  }
});

const ALLOWED_ANALYTICS_RANGES = new Set<CreditAnalyticsRange>(['7d', '30d', '90d', '12m']);

app.get('/api/analytics/credits', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rawRange = typeof req.query['range'] === 'string' ? req.query['range'] : '30d';
    const range: CreditAnalyticsRange = ALLOWED_ANALYTICS_RANGES.has(
      rawRange as CreditAnalyticsRange,
    )
      ? (rawRange as CreditAnalyticsRange)
      : '30d';
    const analytics = await getCreditAnalyticsForUser(user, range);
    res.json(analytics);
  } catch (error: unknown) {
    console.error('Credit analytics route error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch credit analytics.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/script/prepare', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`script:${user.uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before trying again.`,
      });
      return;
    }

    const { text, targetLanguage = 'hi-IN', action = 'transliterate', context = '' } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 2500) {
      res.status(400).json({ error: 'Input text must be between 2 and 2,500 characters.' });
      return;
    }
    const validLang = ALLOWED_LANGUAGES.has(targetLanguage) ? targetLanguage : 'hi-IN';
    const validAction =
      action === 'code_switch' || action === 'draft' ? action : 'transliterate';

    const result = await prepareIndianScriptWithGemini({
      text: text.trim(),
      targetLanguage: validLang,
      action: validAction,
      context: typeof context === 'string' ? context.slice(0, 300) : '',
    });
    res.json(result);
  } catch (error: unknown) {
    console.error('Script prepare error:', error);
    const message = error instanceof Error ? error.message : 'Failed to prepare script.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/tts/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`tts:${user.uid}`, 15, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before generating again.`,
      });
      return;
    }

    const {
      mode = 'single',
      text,
      title,
      voice = 'Kore',
      language = 'en-IN',
      stylePrompt = '',
      secondarySpeaker,
      secondaryVoice,
      secondaryStyle,
      projectId = null,
      useVoiceDesignModel = false,
      isPreview = false,
      analyticsCategory = '',
    } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 4000) {
      res.status(400).json({ error: 'Script text must be between 2 and 4,000 characters.' });
      return;
    }
    if (!ALLOWED_VOICES.has(voice)) {
      res.status(400).json({ error: 'Invalid voice selection.' });
      return;
    }
    if (secondaryVoice && !ALLOWED_VOICES.has(secondaryVoice)) {
      res.status(400).json({ error: 'Invalid secondary voice selection.' });
      return;
    }

    const cleanLanguage = ALLOWED_LANGUAGES.has(language) ? language : 'en-IN';
    const cleanText = text.trim();
    const creditCost = isPreview
      ? 2
      : Math.max(5, Math.min(40, Math.ceil(cleanText.length / 80) * 5));

    const validAnalyticsCategory = CREDIT_USAGE_CATEGORIES.includes(analyticsCategory)
      ? analyticsCategory
      : '';
    const txReason = isPreview
      ? `Voice preview (${voice})${validAnalyticsCategory ? ` · ${validAnalyticsCategory}` : ''}`
      : `${validAnalyticsCategory || 'TTS generation'} (${cleanLanguage})`;

    const debitedUser = await deductCreditsAtomically(user.id, creditCost, txReason);

    if (!debitedUser) {
      res.status(402).json({
        error: `Insufficient credits. This generation requires ${creditCost} credits.`,
      });
      return;
    }

    try {
      const ttsResult = await generateSpeechWithGemini({
        mode: mode === 'dialogue' ? 'dialogue' : 'single',
        text: cleanText,
        voice,
        language: cleanLanguage,
        stylePrompt: typeof stylePrompt === 'string' ? stylePrompt.slice(0, 300) : '',
        secondarySpeaker:
          typeof secondarySpeaker === 'string' ? secondarySpeaker.slice(0, 40) : undefined,
        secondaryVoice: typeof secondaryVoice === 'string' ? secondaryVoice : undefined,
        secondaryStyle:
          typeof secondaryStyle === 'string' ? secondaryStyle.slice(0, 300) : undefined,
        useVoiceDesignModel: Boolean(useVoiceDesignModel),
      });

      if (isPreview) {
        res.json({
          preview: true,
          audioBase64: ttsResult.audioBase64,
          durationSec: ttsResult.durationSec,
          creditsBalance: debitedUser.creditsBalance,
          creditsUsed: creditCost,
          fallbackNotice: ttsResult.fallbackNotice,
        });
        return;
      }

      const saved = await createGenerationRecord({
        userId: user.id,
        projectId: typeof projectId === 'number' ? projectId : null,
        type: 'tts',
        title:
          typeof title === 'string' && title.trim()
            ? title.trim().slice(0, 120)
            : cleanText.slice(0, 48),
        prompt: cleanText,
        voiceName: mode === 'dialogue' ? `${voice} + ${secondaryVoice || 'Puck'}` : voice,
        language: cleanLanguage,
        style: typeof stylePrompt === 'string' ? stylePrompt.slice(0, 120) : '',
        category: mode === 'dialogue' ? 'Dialogue' : 'Speech',
        format: 'wav',
        durationSec: ttsResult.durationSec,
        creditsUsed: creditCost,
        audioBase64: ttsResult.audioBase64,
        metadataJson: JSON.stringify({
          model: ttsResult.modelUsed,
          mode,
          languageUsed: ttsResult.languageUsed,
          fallbackNotice: ttsResult.fallbackNotice,
        }),
      });

      res.json({
        generation: saved,
        creditsBalance: debitedUser.creditsBalance,
        fallbackNotice: ttsResult.fallbackNotice,
      });
    } catch (aiError: unknown) {
      await refundCreditsAtomically(user.id, creditCost, 'Refund: speech generation failed');
      console.error('Gemini TTS error:', aiError);
      const message =
        aiError instanceof Error ? aiError.message : 'Speech generation failed.';
      res.status(502).json({ error: message });
    }
  } catch (error: unknown) {
    console.error('TTS route error:', error);
    const message = error instanceof Error ? error.message : 'Failed to process TTS request.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/sfx/recipe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`sfx:${user.uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before synthesizing again.`,
      });
      return;
    }

    const { prompt, category = 'Cinematic', durationSec = 3 } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.trim().length > 500) {
      res.status(400).json({ error: 'Sound description must be between 3 and 500 characters.' });
      return;
    }
    const validCategory = SFX_CATEGORIES.includes(category as SfxCategory)
      ? (category as SfxCategory)
      : 'Cinematic';
    const numericDuration = Number(durationSec);
    if (!Number.isFinite(numericDuration) || numericDuration < 0.5 || numericDuration > 12) {
      res.status(400).json({ error: 'Duration must be between 0.5 and 12 seconds.' });
      return;
    }

    const creditCost = 3;
    const debitedUser = await deductCreditsAtomically(
      user.id,
      creditCost,
      `SFX synthesis (${validCategory})`,
    );
    if (!debitedUser) {
      res.status(402).json({
        error: `Insufficient credits. Sound effect synthesis requires ${creditCost} credits.`,
      });
      return;
    }

    try {
      const recipe = await generateSfxRecipeWithGemini({
        prompt: prompt.trim(),
        category: validCategory,
        durationSec: numericDuration,
      });

      res.json({
        recipe,
        creditsUsed: creditCost,
        creditsBalance: debitedUser.creditsBalance,
      });
    } catch (aiError: unknown) {
      await refundCreditsAtomically(user.id, creditCost, 'Refund: SFX synthesis failed');
      console.error('SFX Gemini recipe error:', aiError);
      const message =
        aiError instanceof Error ? aiError.message : 'Failed to design sound synthesis recipe.';
      res.status(502).json({ error: message });
    }
  } catch (error: unknown) {
    console.error('SFX recipe route error:', error);
    const message = error instanceof Error ? error.message : 'Failed to synthesize sound effect.';
    res.status(500).json({ error: message });
  }
});

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
]);

app.post('/api/audio/transcribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`transcribe:${user.uid}`, 15, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before transcribing again.`,
      });
      return;
    }

    const { audioBase64, mimeType = 'audio/wav', includeTimestamps = true, languageHint = '' } =
      req.body ?? {};
    if (typeof audioBase64 !== 'string' || audioBase64.length < 32) {
      res.status(400).json({ error: 'Valid audio data is required for transcription.' });
      return;
    }
    if (audioBase64.length > 14_000_000) {
      res.status(413).json({ error: 'Audio payload exceeds 10MB transcription limit.' });
      return;
    }

    const safeMime =
      typeof mimeType === 'string' && ALLOWED_AUDIO_MIME_TYPES.has(mimeType.toLowerCase())
        ? mimeType.toLowerCase()
        : 'audio/wav';

    const creditCost = 4;
    const debitedUser = await deductCreditsAtomically(
      user.id,
      creditCost,
      'Gemini 3.5 Audio Transcription',
    );
    if (!debitedUser) {
      res.status(402).json({
        error: `Insufficient credits. Audio transcription requires ${creditCost} credits.`,
      });
      return;
    }

    try {
      const result = await transcribeAudioWithGemini({
        audioBase64,
        mimeType: safeMime,
        includeTimestamps: Boolean(includeTimestamps),
        languageHint: typeof languageHint === 'string' ? languageHint.slice(0, 80) : '',
      });

      res.json({
        transcript: result.transcript,
        creditsUsed: creditCost,
        creditsBalance: debitedUser.creditsBalance,
      });
    } catch (aiError: unknown) {
      await refundCreditsAtomically(user.id, creditCost, 'Refund: audio transcription failed');
      console.error('Transcription error:', aiError);
      const message =
        aiError instanceof Error ? aiError.message : 'Audio transcription failed.';
      res.status(502).json({ error: message });
    }
  } catch (error: unknown) {
    console.error('Transcribe route error:', error);
    res.status(500).json({ error: 'Failed to process audio transcription.' });
  }
});

app.post('/api/audio/translate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`translate:${user.uid}`, 25, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before translating again.`,
      });
      return;
    }

    const { text, targetLanguage = 'hi-IN', tone = 'Natural studio delivery' } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 4000) {
      res.status(400).json({ error: 'Source text must be between 2 and 4,000 characters.' });
      return;
    }
    const validLang = ALLOWED_LANGUAGES.has(targetLanguage) ? targetLanguage : 'hi-IN';

    const result = await translateScriptWithGemini({
      text: text.trim(),
      targetLanguage: validLang,
      tone: typeof tone === 'string' ? tone.slice(0, 120) : 'Natural studio delivery',
    });

    res.json(result);
  } catch (error: unknown) {
    console.error('Translate route error:', error);
    const message = error instanceof Error ? error.message : 'Failed to translate script.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/creative/script', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const rate = checkRateLimit(`creative:${user.uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before generating again.`,
      });
      return;
    }

    const {
      format = 'youtube',
      topic,
      language = 'hi-IN',
      tone = 'Engaging and clear',
      durationSec = 30,
      hostOne = 'Ananya',
      hostTwo = 'Aarav',
    } = req.body ?? {};

    if (typeof topic !== 'string' || topic.trim().length < 3 || topic.trim().length > 1000) {
      res.status(400).json({ error: 'Topic or premise must be between 3 and 1,000 characters.' });
      return;
    }
    const validFormat =
      format === 'podcast' || format === 'audiobook' || format === 'youtube' || format === 'reels'
        ? format
        : 'youtube';
    const validLang = ALLOWED_LANGUAGES.has(language) ? language : 'hi-IN';

    const draft = await generateCreativeScriptWithGemini({
      format: validFormat,
      topic: topic.trim(),
      language: validLang,
      tone: typeof tone === 'string' ? tone.slice(0, 100) : 'Engaging and clear',
      durationSec: Number(durationSec) || 30,
      hostOne: typeof hostOne === 'string' ? hostOne.slice(0, 30) : 'Ananya',
      hostTwo: typeof hostTwo === 'string' ? hostTwo.slice(0, 30) : 'Aarav',
    });

    res.json(draft);
  } catch (error: unknown) {
    console.error('Creative script route error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate creative script.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/generations/save-audio', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const {
      type,
      title,
      prompt,
      category = '',
      durationSec = 0,
      creditsUsed = 0,
      audioBase64,
      projectId = null,
      metadataJson = '{}',
    } = req.body ?? {};

    if (type !== 'sfx' && type !== 'mix') {
      res.status(400).json({ error: 'Invalid audio type for save.' });
      return;
    }
    if (typeof title !== 'string' || !title.trim() || typeof audioBase64 !== 'string' || !audioBase64) {
      res.status(400).json({ error: 'Title and rendered audio data are required.' });
      return;
    }
    if (audioBase64.length > 14_000_000) {
      res.status(413).json({ error: 'Rendered audio exceeds the 10MB cloud save limit.' });
      return;
    }

    const saved = await createGenerationRecord({
      userId: user.id,
      projectId: typeof projectId === 'number' ? projectId : null,
      type,
      title: title.trim().slice(0, 120),
      prompt: typeof prompt === 'string' ? prompt.slice(0, 1000) : title.trim(),
      category: typeof category === 'string' ? category.slice(0, 60) : '',
      format: 'wav',
      durationSec: Number(durationSec) || 0,
      creditsUsed: Math.max(0, Math.min(50, Number(creditsUsed) || 0)),
      audioBase64,
      metadataJson: typeof metadataJson === 'string' ? metadataJson.slice(0, 4000) : '{}',
    });

    res.json({ generation: saved });
  } catch (error: unknown) {
    console.error('Save audio error:', error);
    const message = error instanceof Error ? error.message : 'Failed to save audio clip.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/generations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const list = await getGenerationsForUser(user.id, 100);
    res.json({ generations: list });
  } catch (error: unknown) {
    console.error('Get generations error:', error);
    res.status(500).json({ error: 'Failed to load generation history.' });
  }
});

app.patch('/api/generations/:id/project', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid generation ID.' });
      return;
    }
    const { projectId } = req.body ?? {};
    const parsedProjectId = projectId === null ? null : Number(projectId);
    if (parsedProjectId !== null && (!Number.isInteger(parsedProjectId) || parsedProjectId <= 0)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const updated = await assignGenerationProject(user.id, id, parsedProjectId);
    if (!updated) {
      res.status(404).json({ error: 'Generation or project not found.' });
      return;
    }
    res.json({ generation: updated });
  } catch (error: unknown) {
    console.error('Assign project error:', error);
    res.status(500).json({ error: 'Failed to update project link.' });
  }
});

app.delete('/api/generations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid generation ID.' });
      return;
    }
    const ok = await deleteGenerationForUser(user.id, id);
    if (!ok) {
      res.status(404).json({ error: 'Generation not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete generation error:', error);
    res.status(500).json({ error: 'Failed to delete generation.' });
  }
});

app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const list = await getProjectsForUser(user.id);
    res.json({ projects: list });
  } catch (error: unknown) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Failed to load projects.' });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const { title, description = '', category = 'Voiceover' } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 100) {
      res.status(400).json({ error: 'Project title must be 2 to 100 characters.' });
      return;
    }
    const validCategory = ALLOWED_PROJECT_CATEGORIES.has(category) ? category : 'Voiceover';
    const created = await createProjectForUser({
      userId: user.id,
      title: title.trim(),
      description: typeof description === 'string' ? description.trim().slice(0, 400) : '',
      category: validCategory,
    });
    res.status(201).json({ project: created });
  } catch (error: unknown) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const ok = await deleteProjectForUser(user.id, id);
    if (!ok) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

app.post('/api/voices/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const { voiceId } = req.body ?? {};
    if (typeof voiceId !== 'string' || !voiceId.trim() || voiceId.length > 80) {
      res.status(400).json({ error: 'Invalid voice ID.' });
      return;
    }
    const result = await toggleFavoriteVoice(user.id, voiceId.trim());
    res.json(result);
  } catch (error: unknown) {
    console.error('Favorite voice error:', error);
    res.status(500).json({ error: 'Failed to toggle favorite voice.' });
  }
});

app.post('/api/voices/custom', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const { name, baseVoice = 'Kore', language = 'en-US', stylePrompt, description = '' } =
      req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      res.status(400).json({ error: 'Voice persona name must be 2 to 60 characters.' });
      return;
    }
    if (!ALLOWED_VOICES.has(baseVoice)) {
      res.status(400).json({ error: 'Invalid base voice.' });
      return;
    }
    if (typeof stylePrompt !== 'string' || stylePrompt.trim().length < 5 || stylePrompt.trim().length > 300) {
      res.status(400).json({ error: 'Style prompt must be 5 to 300 characters.' });
      return;
    }

    const created = await createCustomVoiceForUser({
      userId: user.id,
      name: name.trim(),
      baseVoice,
      language: typeof language === 'string' ? language : 'en-US',
      stylePrompt: stylePrompt.trim(),
      description: typeof description === 'string' ? description.trim().slice(0, 200) : '',
    });
    res.status(201).json({ voice: created });
  } catch (error: unknown) {
    console.error('Create custom voice error:', error);
    res.status(500).json({ error: 'Failed to save custom voice persona.' });
  }
});

app.delete('/api/voices/custom/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid custom voice ID.' });
      return;
    }
    const ok = await deleteCustomVoiceForUser(user.id, id);
    if (!ok) {
      res.status(404).json({ error: 'Voice persona not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete custom voice error:', error);
    res.status(500).json({ error: 'Failed to delete custom voice persona.' });
  }
});

app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error: unknown) {
    console.error('Admin overview route error:', error);
    res.status(500).json({ error: 'Failed to fetch admin overview.' });
  }
});

app.post('/api/admin/credits', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const { targetUserId, delta, reason = 'Admin credit adjustment' } = req.body ?? {};
    const parsedTarget = Number(targetUserId);
    const parsedDelta = Number(delta);
    if (!Number.isInteger(parsedTarget) || parsedTarget <= 0) {
      res.status(400).json({ error: 'Valid targetUserId is required.' });
      return;
    }
    if (!Number.isInteger(parsedDelta) || parsedDelta === 0 || Math.abs(parsedDelta) > 10_000) {
      res.status(400).json({ error: 'Credit adjustment delta must be between -10000 and 10000.' });
      return;
    }

    const updated = await adminAdjustUserCredits(
      parsedTarget,
      parsedDelta,
      typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 140) : 'Admin adjustment',
    );
    if (!updated) {
      res.status(404).json({ error: 'Target user not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (error: unknown) {
    console.error('Admin credit adjustment error:', error);
    res.status(500).json({ error: 'Failed to adjust credits.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AUDIOVERSE AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AUDIOVERSE AI server:', err);
  process.exit(1);
});
