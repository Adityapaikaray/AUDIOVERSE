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
  recordConversionEvent,
  refundCreditsAtomically,
  toggleFavoriteVoice,
} from './src/db/repository.ts';
import {
  generateCreativeScriptWithGemini,
  generateSfxRecipeWithGemini,
  generateSpeechWithElevenLabs,
  generateSpeechWithGemini,
  generateSpeechWithOpenAi,
  hasUserGeminiByokKey,
  prepareIndianScriptWithGemini,
  transcribeAudioWithGemini,
  transcribeAudioWithOpenAi,
  translateScriptWithGemini,
} from './src/server/ai-providers.ts';
import { checkRateLimit } from './src/server/rate-limit.ts';
import {
  BLOG_POSTS,
  PRIVATE_NOINDEX_PATHS,
  getPublicSitemapPaths,
  getRouteSeoMetadata,
} from './src/lib/seo-catalog.ts';
import {
  CREDIT_USAGE_CATEGORIES,
  LANGUAGES,
  SFX_CATEGORIES,
  type CreditAnalyticsRange,
  type SfxCategory,
} from './src/types/studio.ts';

dotenv.config();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '15mb' }));

function resolveCanonicalOrigin(req: express.Request): string {
  const configured = process.env.CANONICAL_ORIGIN?.trim().replace(/\/+$/, '');
  if (configured && configured.startsWith('http')) return configured;
  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (appUrl && appUrl.startsWith('http') && appUrl !== 'MY_APP_URL') return appUrl;
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function extractRefererPath(req: express.Request): string {
  const ref = req.get('referer');
  if (!ref) return '/';
  try {
    return new URL(ref).pathname || '/';
  } catch {
    return '/';
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, '&quot;');
}

function injectRouteSeoHtml(
  html: string,
  pathname: string,
  canonicalOrigin: string,
): { html: string; isNoIndex: boolean } {
  const meta = getRouteSeoMetadata(pathname, canonicalOrigin);
  const verificationToken = process.env.GOOGLE_SITE_VERIFICATION?.trim() || '';

  const headTags: string[] = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="robots" content="${escapeAttr(meta.robots)}" />`,
    ...(meta.keywords.length > 0
      ? [`<meta name="keywords" content="${escapeAttr(meta.keywords.join(', '))}" />`]
      : []),
    ...(verificationToken
      ? [`<meta name="google-site-verification" content="${escapeAttr(verificationToken)}" />`]
      : []),
    `<link rel="canonical" href="${escapeAttr(meta.canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:url" content="${escapeAttr(meta.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="AUDIOVERSE AI" />`,
    `<meta property="og:image" content="${escapeAttr(meta.ogImageUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(meta.ogImageUrl)}" />`,
    ...meta.jsonLdPayloads.map(
      (payload) =>
        `<script type="application/ld+json" data-audioverse-seo="true">${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>`,
    ),
  ];

  const samplesHtml =
    meta.samples.length > 0
      ? `<section aria-label="Verified Audio Samples">${meta.samples
          .map(
            (s) =>
              `<figure><figcaption>${escapeHtml(s.title)} — ${escapeHtml(s.caption)}</figcaption><audio controls preload="none" src="${escapeAttr(s.src)}" title="${escapeAttr(s.alt)}">Your browser does not support audio playback.</audio><p>${escapeHtml(s.transcript)}</p></figure>`,
          )
          .join('')}</section>`
      : '';

  const faqsHtml =
    meta.faqs.length > 0
      ? `<section aria-label="Frequently Asked Questions"><h2>Frequently Asked Questions</h2>${meta.faqs
          .map(
            (f) =>
              `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`,
          )
          .join('')}</section>`
      : '';

  const blogIndexHtml =
    meta.canonicalPath === '/blog'
      ? `<section aria-label="Editorial Tutorials">${BLOG_POSTS.map(
          (post) =>
            `<article><h2><a href="${escapeAttr(post.path)}">${escapeHtml(post.title)}</a></h2><p>${escapeHtml(post.excerpt)}</p></article>`,
        ).join('')}</section>`
      : '';

  const linksHtml =
    meta.internalLinks.length > 0
      ? `<nav aria-label="Related Indian AI Audio Guides"><ul>${meta.internalLinks
          .map((lnk) => `<li><a href="${escapeAttr(lnk.href)}">${escapeHtml(lnk.label)}</a></li>`)
          .join('')}</ul></nav>`
      : '';

  const semanticShell = `<main data-seo-prerender="true"><h1>${escapeHtml(meta.h1)}</h1><p>${escapeHtml(meta.intro)}</p>${samplesHtml}${blogIndexHtml}${faqsHtml}${linksHtml}</main>`;

  let out = html.replace(
    /<!--SEO_HEAD_START-->[\s\S]*?<!--SEO_HEAD_END-->/,
    `<!--SEO_HEAD_START-->\n    ${headTags.join('\n    ')}\n    <!--SEO_HEAD_END-->`,
  );

  out = out.replace('<div id="root"></div>', `<div id="root">${semanticShell}</div>`);

  return {
    html: out,
    isNoIndex: meta.robots === 'noindex, nofollow',
  };
}

// Duplicate domain & trailing-slash 301 canonicalization for crawlable HTML routes
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }

  const reqPath = req.path;
  if (
    reqPath.startsWith('/api/') ||
    reqPath.startsWith('/samples/') ||
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/src/') ||
    reqPath === '/robots.txt' ||
    reqPath === '/sitemap.xml'
  ) {
    next();
    return;
  }

  const hostHeader = (req.get('host') || '').toLowerCase();
  const hostname = hostHeader.split(':')[0];
  const canonicalOrigin = resolveCanonicalOrigin(req);
  const redirectHosts = (process.env.CANONICAL_REDIRECT_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  if (redirectHosts.includes(hostname)) {
    try {
      const targetUrl = new URL(req.originalUrl, canonicalOrigin);
      if (targetUrl.hostname.toLowerCase() !== hostname) {
        res.redirect(301, targetUrl.toString());
        return;
      }
    } catch {
      // ignore invalid URL
    }
  } else if (hostname.startsWith('www.') && !hostname.includes('localhost')) {
    const apexHost = hostHeader.replace(/^www\./i, '');
    const proto =
      req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || req.protocol || 'https';
    res.redirect(301, `${proto}://${apexHost}${req.originalUrl}`);
    return;
  }

  if (reqPath.length > 1 && reqPath.endsWith('/') && !/\.[a-zA-Z0-9]+\/$/.test(reqPath)) {
    const normalizedPath = reqPath.replace(/\/+$/, '');
    const queryIdx = req.originalUrl.indexOf('?');
    const qs = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    res.redirect(301, `${normalizedPath}${qs}`);
    return;
  }

  next();
});

app.get('/robots.txt', (req, res) => {
  const canonicalOrigin = resolveCanonicalOrigin(req);
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Allow: /samples/',
    'Disallow: /api/',
    ...Array.from(PRIVATE_NOINDEX_PATHS).map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${canonicalOrigin}/sitemap.xml`,
    '',
  ];
  res.type('text/plain; charset=utf-8').send(lines.join('\n'));
});

app.get('/sitemap.xml', (req, res) => {
  const canonicalOrigin = resolveCanonicalOrigin(req);
  const entries = getPublicSitemapPaths();
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (entry) =>
        `  <url><loc>${escapeHtml(`${canonicalOrigin}${entry.path}`)}</loc><lastmod>${entry.lastmod}</lastmod><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`,
    ),
    '</urlset>',
  ].join('\n');

  res.type('application/xml; charset=utf-8').send(xml);
});

app.get(/^\/google([a-zA-Z0-9]+)\.html$/, (req, res, next) => {
  const expectedFile = process.env.GOOGLE_SITE_VERIFICATION_FILE?.trim();
  const requestedFile = req.path.replace(/^\/+/, '');
  if (expectedFile && expectedFile === requestedFile) {
    res.type('text/plain; charset=utf-8').send(`google-site-verification: ${expectedFile}`);
    return;
  }
  next();
});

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
  return getOrCreateUser({
    uid,
    email,
    displayName,
    photoUrl,
    sourcePath: extractRefererPath(req),
  });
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

import {
  getUserAiConnection,
  saveUserApiKeyConnection,
  removeUserAiConnection,
  getDecryptedApiKeyForUser,
} from './src/db/ai-connections.ts';
import { GoogleGenAI } from '@google/genai';
import { CredentialStorageError } from './src/server/encryption.ts';
import { creditsForGeneration } from './src/server/credential-selection.ts';
import {
  deleteProviderConnection,
  getProviderKey,
  hasProviderConnection,
  listProviderConnections,
  recordProviderValidation,
  saveProviderConnection,
  type ProviderId,
} from './src/db/provider-connections.ts';

const PROVIDERS: Record<ProviderId, { name: string }> = {
  openai: { name: 'OpenAI' },
  gemini: { name: 'Google Gemini' },
  elevenlabs: { name: 'ElevenLabs' },
};
function credentialStorageFailure(error: unknown): { status: number; message: string } {
  if (!(error instanceof CredentialStorageError)) return { status: 503, message: 'Credential storage is unavailable. Please try again later.' };
  const messages: Record<CredentialStorageError['code'], string> = {
    KMS_CONFIG_MISSING: 'Secure key storage is not configured. Contact the AUDIOVERSE administrator.',
    KMS_IDENTITY_UNAVAILABLE: 'The server identity could not access secure key storage. Contact the AUDIOVERSE administrator.',
    KMS_PERMISSION_DENIED: 'Secure key storage permission is missing. Contact the AUDIOVERSE administrator.',
    KMS_KEY_NOT_FOUND: 'Secure key storage is misconfigured. Contact the AUDIOVERSE administrator.',
    KMS_UNAVAILABLE: 'Secure key storage is temporarily unavailable. Please try again later.',
    LEGACY_KEY_UNAVAILABLE: 'An existing saved credential needs its previous encryption key. Contact the AUDIOVERSE administrator.',
    CREDENTIAL_CIPHERTEXT_INVALID: 'A saved credential could not be decrypted. Reconnect that provider key.',
  };
  return { status: 503, message: messages[error.code] };
}
const isProviderId = (value: unknown): value is ProviderId =>
  typeof value === 'string' && Object.hasOwn(PROVIDERS, value);

async function validateProviderKey(provider: ProviderId, key: string): Promise<boolean> {
  const response = await fetch(
    provider === 'openai' ? 'https://api.openai.com/v1/models'
      : provider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta/models'
        : 'https://api.elevenlabs.io/v1/user',
    {
      headers: provider === 'openai' ? { Authorization: `Bearer ${key}` }
        : provider === 'gemini' ? { 'x-goog-api-key': key }
          : { 'xi-api-key': key },
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (response.status === 429 || response.status >= 500) throw new Error('PROVIDER_UNAVAILABLE');
  return response.ok;
}

app.get('/api/settings/provider-connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ connections: await listProviderConnections(user.id) });
  } catch {
    res.status(500).json({ error: 'Unable to load provider connections.' });
  }
});

app.post('/api/settings/provider-connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const rate = checkRateLimit(`provider_key:${user.uid}`, 10, 60_000);
    if (!rate.allowed) { res.status(429).json({ error: 'Too many connection attempts. Please wait and try again.' }); return; }
    const { provider, apiKey } = req.body ?? {};
    if (!isProviderId(provider) || typeof apiKey !== 'string' || apiKey.trim().length < 12 || apiKey.length > 512) {
      res.status(400).json({ error: 'Choose a supported provider and enter a valid API key.' }); return;
    }
    let valid: boolean;
    try { valid = await validateProviderKey(provider, apiKey.trim()); }
    catch { res.status(502).json({ error: `${PROVIDERS[provider].name} is temporarily unavailable. Try again later.` }); return; }
    if (!valid) { res.status(400).json({ error: `${PROVIDERS[provider].name} could not verify this key. Check it and try again.` }); return; }
    const connection = await saveProviderConnection(user.id, provider, apiKey.trim());
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, connection });
  } catch (error) {
    const failure = credentialStorageFailure(error);
    console.error('Provider credential persistence failed:', error instanceof CredentialStorageError ? error.code : 'DATABASE_UNAVAILABLE');
    res.status(failure.status).json({ error: failure.message });
  }
});

app.post('/api/settings/provider-connections/test', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const { provider } = req.body ?? {};
    if (!isProviderId(provider)) { res.status(400).json({ error: 'Choose a supported provider.' }); return; }
    const key = await getProviderKey(user.id, provider);
    if (!key) { res.status(404).json({ error: 'No saved connection exists for this provider.' }); return; }
    const rate = checkRateLimit(`provider_test:${user.uid}`, 20, 60_000);
    if (!rate.allowed) { res.status(429).json({ error: 'Too many connection tests. Please wait and try again.' }); return; }
    let valid: boolean;
    try { valid = await validateProviderKey(provider, key); }
    catch { res.status(502).json({ error: `${PROVIDERS[provider].name} is temporarily unavailable. Try again later.` }); return; }
    await recordProviderValidation(user.id, provider, valid);
    res.setHeader('Cache-Control', 'no-store');
    if (!valid) { res.status(400).json({ error: `${PROVIDERS[provider].name} rejected the saved key. Please check the key.` }); return; }
    res.json({ success: true, message: `${PROVIDERS[provider].name} connection verified.` });
  } catch (error) {
    if (error instanceof CredentialStorageError) {
      console.error('Provider credential decryption failed:', error.code);
      const failure = credentialStorageFailure(error);
      res.status(failure.status).json({ error: failure.message });
      return;
    }
    console.error('Provider connection test failed.');
    res.status(502).json({ error: 'Connection test failed. Try again later.' });
  }
});

app.delete('/api/settings/provider-connections/:provider', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    if (!isProviderId(req.params.provider)) { res.status(400).json({ error: 'Unsupported provider.' }); return; }
    await deleteProviderConnection(user.id, req.params.provider);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Unable to remove provider connection.' });
  }
});

app.get('/api/settings/ai-connection', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const conn = await getUserAiConnection(user.id);
    res.json(conn);
  } catch (error: unknown) {
    const failure = credentialStorageFailure(error);
    console.error('Get AI connection failed:', error instanceof CredentialStorageError ? error.code : 'DATABASE_UNAVAILABLE');
    res.status(failure.status).json({ error: failure.message });
  }
});

app.post('/api/settings/gemini-key', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const rate = checkRateLimit(`gemini_key:${user.uid}`, 10, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait before saving another key.' });
      return;
    }

    const { apiKey } = req.body ?? {};
    if (typeof apiKey !== 'string' || !apiKey.trim() || apiKey.trim().length < 20) {
      res.status(400).json({ error: 'Valid Gemini API key is required.' });
      return;
    }

    const trimmedKey = apiKey.trim();
    // Validate key via test request to Gemini
    try {
      const testAi = new GoogleGenAI({ apiKey: trimmedKey });
      await testAi.interactions.create({
        model: 'gemini-4-hydrogen',
        input: 'ping',
        store: false,
      });
    } catch (testErr: unknown) {
      res.status(400).json({ error: 'Gemini could not verify this API key. Check it and try again.' });
      return;
    }

    const saved = await saveUserApiKeyConnection(user.id, trimmedKey);
    res.json({ success: true, ...saved });
  } catch (error: unknown) {
    const failure = credentialStorageFailure(error);
    console.error('Save Gemini key failed:', error instanceof CredentialStorageError ? error.code : 'DATABASE_UNAVAILABLE');
    res.status(failure.status).json({ error: failure.message });
  }
});

app.post('/api/settings/gemini-key/test', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const { apiKey } = req.body ?? {};
    const keyToTest = typeof apiKey === 'string' && apiKey.trim() ? apiKey.trim() : null;

    let targetKey = keyToTest;
    if (!targetKey) {
      const conn = await getUserAiConnection(user.id);
      if (conn.connectionType !== 'gemini_api_key') {
        res.status(400).json({ error: 'No active Gemini API key found to test.' });
        return;
      }
      const { getDecryptedApiKeyForUser } = await import('./src/db/ai-connections.ts');
      targetKey = await getDecryptedApiKeyForUser(user.id);
    }

    if (!targetKey) {
      res.status(400).json({ error: 'API key is required for testing.' });
      return;
    }

    const testAi = new GoogleGenAI({ apiKey: targetKey });
    await testAi.interactions.create({
      model: 'gemini-4-hydrogen',
      input: 'ping',
      store: false,
    });

    res.json({ success: true, message: 'Gemini connected successfully.' });
  } catch (error: unknown) {
    if (error instanceof CredentialStorageError) {
      const failure = credentialStorageFailure(error);
      console.error('Test Gemini key storage failed:', error.code);
      res.status(failure.status).json({ error: failure.message });
      return;
    }
    console.error('Test Gemini key failed.');
    res.status(502).json({ error: 'Gemini could not verify the API key. Check it and try again.' });
  }
});

app.delete('/api/settings/ai-connection', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const cleared = await removeUserAiConnection(user.id);
    res.json({ success: true, ...cleared });
  } catch (error: unknown) {
    console.error('Remove AI connection failed:', error instanceof CredentialStorageError ? error.code : 'DATABASE_UNAVAILABLE');
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message });
  }
});

const ALLOWED_CONVERSION_EVENTS = new Set([
  'user_registered',
  'generation_success',
  'seo_landing_cta',
]);

app.post('/api/analytics/conversion', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const {
      eventType,
      toolId = 'studio',
      language = 'en-IN',
      creditsUsed = 0,
      sourcePath = '/',
      metadata = {},
    } = req.body ?? {};
    if (typeof eventType !== 'string' || !ALLOWED_CONVERSION_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Invalid conversion event type.' });
      return;
    }
    const saved = await recordConversionEvent({
      userId: user.id,
      eventType: eventType as 'user_registered' | 'generation_success' | 'seo_landing_cta',
      toolId: typeof toolId === 'string' ? toolId : 'studio',
      language: typeof language === 'string' ? language : 'en-IN',
      creditsUsed: Number(creditsUsed) || 0,
      sourcePath: typeof sourcePath === 'string' ? sourcePath : '/',
      metadata: typeof metadata === 'object' && metadata !== null ? metadata : {},
    });
    res.json({ recorded: Boolean(saved), eventId: saved?.id ?? null });
  } catch (error: unknown) {
    console.error('Authenticated conversion analytics error:', error);
    res.status(500).json({ error: 'Failed to record conversion event.' });
  }
});

app.post('/api/analytics/conversion-public', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    const rate = checkRateLimit(`conv_pub:${clientIp}`, 25, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many conversion pings.' });
      return;
    }
    const { eventType, toolId = 'studio', language = 'en-IN', sourcePath = '/', metadata = {} } =
      req.body ?? {};
    if (eventType !== 'seo_landing_cta') {
      res.status(400).json({ error: 'Only seo_landing_cta is allowed for public tracking.' });
      return;
    }
    const saved = await recordConversionEvent({
      userId: null,
      eventType: 'seo_landing_cta',
      toolId: typeof toolId === 'string' ? toolId : 'studio',
      language: typeof language === 'string' ? language : 'en-IN',
      creditsUsed: 0,
      sourcePath: typeof sourcePath === 'string' ? sourcePath : '/',
      metadata: typeof metadata === 'object' && metadata !== null ? metadata : {},
    });
    res.json({ recorded: Boolean(saved), eventId: saved?.id ?? null });
  } catch (error: unknown) {
    console.error('Public conversion analytics error:', error);
    res.status(500).json({ error: 'Failed to record CTA conversion.' });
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

    const result = await prepareIndianScriptWithGemini(
      {
        text: text.trim(),
        targetLanguage: validLang,
        action: validAction,
        context: typeof context === 'string' ? context.slice(0, 300) : '',
      },
      user.id,
    );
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
    const characterCount = Array.from(cleanText).length;

    const requestedProvider = typeof req.body?.provider === 'string' ? req.body.provider.toLowerCase() : '';
    let chosenProvider = 'managed';
    let byokKey: string | null = null;

    if (requestedProvider && !['managed', 'openai', 'gemini', 'elevenlabs'].includes(requestedProvider)) {
      res.status(400).json({ error: 'Choose a supported speech provider.' });
      return;
    }
    if (requestedProvider === 'openai') {
      byokKey = await getProviderKey(user.id, 'openai');
      if (!byokKey) {
        res.status(400).json({ error: 'OpenAI API key not connected. Connect it in API Connections first.' });
        return;
      }
      chosenProvider = 'openai';
    } else if (requestedProvider === 'elevenlabs') {
      byokKey = await getProviderKey(user.id, 'elevenlabs');
      if (!byokKey) {
        res.status(400).json({ error: 'ElevenLabs API key not connected. Connect it in API Connections first.' });
        return;
      }
      chosenProvider = 'elevenlabs';
    } else if (requestedProvider === 'gemini') {
      byokKey = (await getProviderKey(user.id, 'gemini')) || (await getDecryptedApiKeyForUser(user.id));
      if (!byokKey) {
        res.status(400).json({ error: 'Gemini API key not connected. Connect it in API Connections first.' });
        return;
      }
      chosenProvider = 'gemini';
    } else if (requestedProvider === 'managed') {
      chosenProvider = 'managed';
    } else {
      const geminiByok = (await getProviderKey(user.id, 'gemini')) || (await getDecryptedApiKeyForUser(user.id));
      if (geminiByok) {
        byokKey = geminiByok;
        chosenProvider = 'gemini';
      } else if (!requestedProvider) {
        const openAiKey = await getProviderKey(user.id, 'openai');
        const elevenLabsKey = openAiKey ? null : await getProviderKey(user.id, 'elevenlabs');
        if (openAiKey) {
          byokKey = openAiKey;
          chosenProvider = 'openai';
        } else if (elevenLabsKey) {
          byokKey = elevenLabsKey;
          chosenProvider = 'elevenlabs';
        }
      }
    }

    const isByok = Boolean(byokKey);
    const creditCost = isByok ? 0 : isPreview ? 2 : Math.max(1, characterCount);
    const validAnalyticsCategory = CREDIT_USAGE_CATEGORIES.includes(analyticsCategory)
      ? analyticsCategory
      : '';

    let debitedUser = user;
    if (creditCost > 0) {
      const txReason = isPreview
        ? `Voice preview (${voice})${validAnalyticsCategory ? ` · ${validAnalyticsCategory}` : ''}`
        : `${validAnalyticsCategory || 'TTS generation'} (${cleanLanguage})`;

      const debited = await deductCreditsAtomically(user.id, creditCost, txReason);
      if (!debited) {
        res.status(402).json({
          error: `Insufficient credits. This generation requires ${creditCost} credits.`,
        });
        return;
      }
      debitedUser = debited;
    }

    try {
      let ttsResult: { audioBase64: string; durationSec: number; modelUsed: string; languageUsed?: string; fallbackNotice?: string };

      if (chosenProvider === 'openai' && byokKey) {
        ttsResult = {
          ...(await generateSpeechWithOpenAi(byokKey, { text: cleanText, voice })),
          languageUsed: cleanLanguage,
        };
      } else if (chosenProvider === 'elevenlabs' && byokKey) {
        ttsResult = {
          ...(await generateSpeechWithElevenLabs(byokKey, { text: cleanText })),
          languageUsed: cleanLanguage,
        };
      } else {
        ttsResult = await generateSpeechWithGemini(
          {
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
          },
          chosenProvider === 'managed' ? undefined : user.id,
        );
      }

      if (isPreview) {
        res.json({
          preview: true,
          audioBase64: ttsResult.audioBase64,
          durationSec: ttsResult.durationSec,
          creditsBalance: debitedUser.creditsBalance,
          creditsUsed: creditCost,
          provider: chosenProvider,
          isByok,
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
        format: chosenProvider === 'elevenlabs' ? 'mp3' : 'wav',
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

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'tts',
        language: cleanLanguage,
        creditsUsed: creditCost,
        sourcePath: extractRefererPath(req),
        metadata: { mode, voice, analyticsCategory: validAnalyticsCategory || 'TTS' },
      });

      res.json({
        generation: saved,
        creditsBalance: debitedUser.creditsBalance,
        creditsUsed: creditCost,
        provider: chosenProvider,
        isByok,
        fallbackNotice: ttsResult.fallbackNotice,
      });
    } catch (aiError: unknown) {
      if (creditCost > 0) {
        await refundCreditsAtomically(user.id, creditCost, 'Refund: speech generation failed');
      }
      console.error('Speech generation failed:', aiError instanceof CredentialStorageError ? aiError.code : 'PROVIDER_REQUEST_FAILED');
      const failure = credentialStorageFailure(aiError);
      res.status(aiError instanceof CredentialStorageError ? failure.status : 502).json({
        error: aiError instanceof CredentialStorageError ? failure.message : `${chosenProvider === 'managed' ? 'Gemini' : chosenProvider} speech generation failed. Check the saved connection and try again.`,
      });
    }
  } catch (error: unknown) {
    console.error('TTS route failed:', error instanceof CredentialStorageError ? error.code : 'REQUEST_FAILED');
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message });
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
    const usesByok = await hasUserGeminiByokKey(user.id);
    if (!usesByok && (await hasProviderConnection(user.id, 'openai') || await hasProviderConnection(user.id, 'elevenlabs'))) {
      res.status(400).json({ error: 'Sound effect recipe generation requires Gemini. Connect a Gemini key or disconnect the other provider to use managed AI.' });
      return;
    }
    const chargedCredits = creditsForGeneration(usesByok, creditCost);
    const debitedUser = chargedCredits > 0 ? await deductCreditsAtomically(
      user.id,
      chargedCredits,
      `SFX synthesis (${validCategory})`,
    ) : user;
    if (!debitedUser) {
      res.status(402).json({
        error: `Insufficient credits. Sound effect synthesis requires ${creditCost} credits.`,
      });
      return;
    }

    try {
      const recipe = await generateSfxRecipeWithGemini(
        {
          prompt: prompt.trim(),
          category: validCategory,
          durationSec: numericDuration,
        },
        user.id,
      );

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'sfx',
        language: 'en-IN',
        creditsUsed: chargedCredits,
        sourcePath: extractRefererPath(req),
        metadata: { category: validCategory, durationSec: numericDuration },
      });

      res.json({
        recipe,
        creditsUsed: chargedCredits,
        creditsBalance: debitedUser.creditsBalance,
      });
    } catch (aiError: unknown) {
      if (chargedCredits > 0) await refundCreditsAtomically(user.id, chargedCredits, 'Refund: SFX synthesis failed');
      console.error('SFX recipe failed:', aiError instanceof CredentialStorageError ? aiError.code : 'PROVIDER_REQUEST_FAILED');
      const failure = credentialStorageFailure(aiError);
      res.status(aiError instanceof CredentialStorageError ? failure.status : 502).json({
        error: aiError instanceof CredentialStorageError ? failure.message : 'Gemini could not design the sound synthesis recipe. Try again later.',
      });
    }
  } catch (error: unknown) {
    console.error('SFX recipe route failed:', error instanceof CredentialStorageError ? error.code : 'REQUEST_FAILED');
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message });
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

    const requestedProvider = typeof req.body?.provider === 'string' ? req.body.provider.toLowerCase() : '';
    let chosenProvider = 'gemini';
    let byokKey: string | null = null;

    if (requestedProvider && !['managed', 'openai', 'gemini'].includes(requestedProvider)) {
      res.status(400).json({ error: 'This provider does not support audio transcription.' });
      return;
    }
    if (requestedProvider === 'openai') {
      byokKey = await getProviderKey(user.id, 'openai');
      if (!byokKey) {
        res.status(400).json({ error: 'OpenAI API key not connected. Connect it in API Connections first.' });
        return;
      }
      chosenProvider = 'openai';
    } else if (requestedProvider === 'managed') {
      chosenProvider = 'managed';
    } else if (requestedProvider === 'gemini') {
      byokKey = (await getProviderKey(user.id, 'gemini')) || (await getDecryptedApiKeyForUser(user.id));
      if (!byokKey) {
        res.status(400).json({ error: 'Gemini API key not connected. Connect it in API Connections first.' });
        return;
      }
      chosenProvider = 'gemini';
    } else {
      const geminiByok = (await getProviderKey(user.id, 'gemini')) || (await getDecryptedApiKeyForUser(user.id));
      if (geminiByok) {
        byokKey = geminiByok;
      } else {
        const openAiKey = await getProviderKey(user.id, 'openai');
        if (openAiKey) {
          byokKey = openAiKey;
          chosenProvider = 'openai';
        } else if (await getProviderKey(user.id, 'elevenlabs')) {
          res.status(400).json({ error: 'ElevenLabs does not support transcription. Connect Gemini or OpenAI, or choose managed AI.' });
          return;
        }
      }
    }

    const isByok = Boolean(byokKey);
    const creditCost = isByok ? 0 : 4;
    let debitedUser = user;

    if (creditCost > 0) {
      const debited = await deductCreditsAtomically(
        user.id,
        creditCost,
        'Gemini 3.5 Audio Transcription',
      );
      if (!debited) {
        res.status(402).json({
          error: `Insufficient credits. Audio transcription requires ${creditCost} credits.`,
        });
        return;
      }
      debitedUser = debited;
    }

    try {
      let transcriptText = '';
      if (chosenProvider === 'openai' && byokKey) {
        const result = await transcribeAudioWithOpenAi(byokKey, audioBase64, safeMime);
        transcriptText = result.transcript;
      } else {
        const result = await transcribeAudioWithGemini(
          {
            audioBase64,
            mimeType: safeMime,
            includeTimestamps: Boolean(includeTimestamps),
            languageHint: typeof languageHint === 'string' ? languageHint.slice(0, 80) : '',
          },
          chosenProvider === 'managed' ? undefined : user.id,
        );
        transcriptText = result.transcript;
      }

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'audio_transcription',
        language: typeof languageHint === 'string' && languageHint ? languageHint : 'en-IN',
        creditsUsed: creditCost,
        sourcePath: extractRefererPath(req),
        metadata: { provider: chosenProvider, isByok },
      });

      res.json({
        transcript: transcriptText,
        creditsUsed: creditCost,
        creditsBalance: debitedUser.creditsBalance,
        provider: chosenProvider,
        isByok,
      });
    } catch (aiError: unknown) {
      if (creditCost > 0) {
        await refundCreditsAtomically(user.id, creditCost, 'Refund: audio transcription failed');
      }
      console.error('Transcription failed:', aiError instanceof CredentialStorageError ? aiError.code : 'PROVIDER_REQUEST_FAILED');
      const failure = credentialStorageFailure(aiError);
      res.status(aiError instanceof CredentialStorageError ? failure.status : 502).json({
        error: aiError instanceof CredentialStorageError ? failure.message : `${chosenProvider === 'openai' ? 'OpenAI' : 'Gemini'} transcription failed. Check the saved connection and try again.`,
      });
    }
  } catch (error: unknown) {
    console.error('Transcription route failed:', error instanceof CredentialStorageError ? error.code : 'REQUEST_FAILED');
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message });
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

    const result = await translateScriptWithGemini(
      {
        text: text.trim(),
        targetLanguage: validLang,
        tone: typeof tone === 'string' ? tone.slice(0, 120) : 'Natural studio delivery',
      },
      user.id,
    );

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

    const draft = await generateCreativeScriptWithGemini(
      {
        format: validFormat,
        topic: topic.trim(),
        language: validLang,
        tone: typeof tone === 'string' ? tone.slice(0, 100) : 'Engaging and clear',
        durationSec: Number(durationSec) || 30,
        hostOne: typeof hostOne === 'string' ? hostOne.slice(0, 30) : 'Ananya',
        hostTwo: typeof hostTwo === 'string' ? hostTwo.slice(0, 30) : 'Aarav',
      },
      user.id,
    );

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

    void recordConversionEvent({
      userId: user.id,
      eventType: 'generation_success',
      toolId: type,
      language: 'en-IN',
      creditsUsed: Math.max(0, Math.min(50, Number(creditsUsed) || 0)),
      sourcePath: extractRefererPath(req),
      metadata: { category: typeof category === 'string' ? category : '' },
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
    const canonicalOrigin = resolveCanonicalOrigin(req);
    const verificationToken = process.env.GOOGLE_SITE_VERIFICATION?.trim() ?? '';
    const verificationFile = process.env.GOOGLE_SITE_VERIFICATION_FILE?.trim() ?? '';
    const gaMeasurementId = process.env.VITE_GA_MEASUREMENT_ID?.trim() ?? '';
    res.json({
      ...overview,
      seoConfig: {
        canonicalOrigin,
        googleSiteVerificationConfigured: Boolean(verificationToken),
        googleSiteVerificationFile: verificationFile || null,
        gaMeasurementConfigured: Boolean(gaMeasurementId),
        sitemapUrl: `${canonicalOrigin}/sitemap.xml`,
        robotsUrl: `${canonicalOrigin}/robots.txt`,
        indexedRoutesCount: getPublicSitemapPaths().length,
      },
    });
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

function isNonHtmlAssetPath(reqPath: string): boolean {
  if (reqPath.startsWith('/api/') || reqPath.startsWith('/@') || reqPath.startsWith('/src/')) {
    return true;
  }
  return /\.[a-zA-Z0-9]{1,8}$/.test(reqPath) && !reqPath.endsWith('.html');
}

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (isNonHtmlAssetPath(req.path)) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const canonicalOrigin = resolveCanonicalOrigin(req);
        const { html, isNoIndex } = injectRouteSeoHtml(transformed, req.path, canonicalOrigin);
        if (isNoIndex) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res, next) => {
      if (isNonHtmlAssetPath(req.path)) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        res.status(404).send('Build output not found');
        return;
      }
      const rawHtml = fs.readFileSync(indexFile, 'utf-8');
      const canonicalOrigin = resolveCanonicalOrigin(req);
      const { html, isNoIndex } = injectRouteSeoHtml(rawHtml, req.path, canonicalOrigin);
      if (isNoIndex) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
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
