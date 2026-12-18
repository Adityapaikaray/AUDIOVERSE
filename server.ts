import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth as defaultRequireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  assignGenerationProject,
  createCustomVoiceForUser,
  createGenerationRecord,
  createProjectForUser,
  deleteCustomVoiceForUser,
  deleteGenerationForUser,
  deleteProjectForUser,
  getAdminOverview as defaultGetAdminOverview,
  getDashboardData as defaultGetDashboardData,
  getGenerationsForUser,
  getOrCreateUser as defaultGetOrCreateUser,
  getProjectsForUser,
  recordConversionEvent,
  toggleFavoriteVoice,
  updateProjectForUser,
} from './src/db/repository.ts';
import {
  getDecryptedApiKeyForUser,
  getUserAiConnection,
  removeUserAiConnection,
  saveUserApiKeyConnection,
} from './src/db/ai-connections.ts';
import {
  deleteProviderConnection as defaultDeleteProviderConnection,
  getProviderKey as defaultGetProviderKey,
  listProviderConnections as defaultListProviderConnections,
  recordProviderValidation as defaultRecordProviderValidation,
  saveProviderConnection as defaultSaveProviderConnection,
  touchProviderLastUsed,
  type ProviderId,
} from './src/db/provider-connections.ts';
import {
  getProviderPreferences as defaultGetProviderPreferences,
  saveProviderPreferences as defaultSaveProviderPreferences,
} from './src/db/provider-preferences.ts';
import {
  getByokUsageSummary as defaultGetByokUsageSummary,
  recordByokUsageEvent,
  type UsageTimeframe,
} from './src/db/byok-usage.ts';
import {
  generateCreativeScriptWithGemini,
  generateCreativeScriptWithOpenAi,
  generateSfxRecipeWithGemini,
  generateSfxRecipeWithOpenAi,
  generateSpeechWithElevenLabs,
  generateSpeechWithGemini,
  generateSpeechWithOpenAi,
  prepareIndianScriptWithGemini,
  prepareIndianScriptWithOpenAi,
  ProviderUpstreamError,
  transcribeAudioWithGemini,
  transcribeAudioWithOpenAi,
  translateScriptWithGemini,
  translateScriptWithOpenAi,
} from './src/server/ai-providers.ts';
import {
  CredentialStorageError,
  getEncryptionStorageStatus as defaultGetEncryptionStorageStatus,
} from './src/server/encryption.ts';
import {
  ALL_CAPABILITIES,
  countGraphemes,
  isValidProviderId,
  PROVIDER_REGISTRY,
  type ProviderCapabilityId,
} from './src/server/provider-registry.ts';
import {
  ProviderRoutingError,
  resolveByokProviderRoute as defaultResolveByokProviderRoute,
} from './src/server/provider-router.ts';
import { checkRateLimit as defaultCheckRateLimit } from './src/server/rate-limit.ts';
import {
  BLOG_POSTS,
  PRIVATE_NOINDEX_PATHS,
  getPublicSitemapPaths,
  getRouteSeoMetadata,
} from './src/lib/seo-catalog.ts';
import {
  LANGUAGES,
  SFX_CATEGORIES,
  type SfxCategory,
} from './src/types/studio.ts';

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

async function defaultValidateProviderKey(provider: ProviderId, key: string): Promise<boolean> {
  const response = await fetch(
    provider === 'openai'
      ? 'https://api.openai.com/v1/models'
      : provider === 'gemini'
        ? 'https://generativelanguage.googleapis.com/v1beta/models'
        : 'https://api.elevenlabs.io/v1/user',
    {
      headers:
        provider === 'openai'
          ? { Authorization: `Bearer ${key}` }
          : provider === 'gemini'
            ? { 'x-goog-api-key': key }
            : { 'xi-api-key': key },
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (response.status === 429 || response.status >= 500) {
    throw new Error('PROVIDER_UNAVAILABLE');
  }
  return response.ok;
}

export interface StudioAppDeps {
  requireAuth: typeof defaultRequireAuth;
  getOrCreateUser: typeof defaultGetOrCreateUser;
  getEncryptionStorageStatus: typeof defaultGetEncryptionStorageStatus;
  checkRateLimit: typeof defaultCheckRateLimit;
  validateProviderKey: typeof defaultValidateProviderKey;
  getDashboardData: typeof defaultGetDashboardData;
  listProviderConnections: typeof defaultListProviderConnections;
  saveProviderConnection: typeof defaultSaveProviderConnection;
  getProviderKey: typeof defaultGetProviderKey;
  recordProviderValidation: typeof defaultRecordProviderValidation;
  deleteProviderConnection: typeof defaultDeleteProviderConnection;
  getProviderPreferences: typeof defaultGetProviderPreferences;
  saveProviderPreferences: typeof defaultSaveProviderPreferences;
  getByokUsageSummary: typeof defaultGetByokUsageSummary;
  getAdminOverview: typeof defaultGetAdminOverview;
  resolveByokProviderRoute: typeof defaultResolveByokProviderRoute;
}

export function createStudioApp(overrides: Partial<StudioAppDeps> = {}): express.Express {
  const {
    requireAuth = defaultRequireAuth,
    getOrCreateUser = defaultGetOrCreateUser,
    getEncryptionStorageStatus = defaultGetEncryptionStorageStatus,
    checkRateLimit = defaultCheckRateLimit,
    validateProviderKey = defaultValidateProviderKey,
    getDashboardData = defaultGetDashboardData,
    listProviderConnections = defaultListProviderConnections,
    saveProviderConnection = defaultSaveProviderConnection,
    getProviderKey = defaultGetProviderKey,
    recordProviderValidation = defaultRecordProviderValidation,
    deleteProviderConnection = defaultDeleteProviderConnection,
    getProviderPreferences = defaultGetProviderPreferences,
    saveProviderPreferences = defaultSaveProviderPreferences,
    getByokUsageSummary = defaultGetByokUsageSummary,
    getAdminOverview = defaultGetAdminOverview,
    resolveByokProviderRoute = defaultResolveByokProviderRoute,
  } = overrides;

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '15mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'microphone=(), geolocation=(), camera=()');
    next();
  });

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

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr', 'alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer', 'coral', 'sage', 'ash']);
const ALLOWED_LANGUAGES = new Set(LANGUAGES.map((l) => l.code));
const ALLOWED_PROJECT_CATEGORIES = new Set([
  'Voiceover',
  'Podcast',
  'Sound Design',
  'Narration',
  'Mix',
]);

function credentialStorageFailure(error: unknown): { status: number; code: string; message: string } {
  if (!(error instanceof CredentialStorageError)) {
    return {
      status: 503,
      code: 'CREDENTIAL_STORAGE_UNAVAILABLE',
      message: 'Secure credential storage is temporarily unavailable. Please try again later.',
    };
  }
  const messages: Record<CredentialStorageError['code'], string> = {
    ENCRYPTION_KEY_MISSING: 'Secure credential encryption key is not configured on the server (ENCRYPTION_MASTER_KEY). Contact the administrator.',
    ENCRYPTION_KEY_TOO_SHORT: 'Server encryption master key does not meet the 32-character minimum requirement.',
    ENCRYPTION_KEY_VERSION_UNAVAILABLE: 'The encryption key version for this saved credential is missing from the server keyring. Reconnect your API key.',
    KMS_CONFIG_MISSING: 'Cloud KMS configuration is incomplete on the server. Set KMS env vars or ENCRYPTION_MASTER_KEY.',
    KMS_IDENTITY_UNAVAILABLE: 'The server identity could not access Cloud KMS.',
    KMS_PERMISSION_DENIED: 'Cloud KMS encrypt/decrypt permission is missing for this runtime identity. Grant roles/cloudkms.cryptoKeyEncrypterDecrypter or set ENCRYPTION_PROVIDER=env with ENCRYPTION_MASTER_KEY.',
    KMS_KEY_NOT_FOUND: 'Configured Cloud KMS crypto key was not found.',
    KMS_UNAVAILABLE: 'Cloud KMS is temporarily unavailable. Try again shortly.',
    LEGACY_KEY_UNAVAILABLE: 'A saved legacy credential requires its original encryption key.',
    CREDENTIAL_CIPHERTEXT_INVALID: 'A saved credential could not be verified or decrypted. Reconnect that provider API key.',
  };
  return { status: 503, code: error.code, message: messages[error.code] };
}

function sendAiRouteError(res: express.Response, error: unknown, fallbackMsg: string) {
  if (error instanceof ProviderRoutingError) {
    res.status(error.status).json({
      error: error.message,
      code: error.code,
      details: error.details,
    });
    return;
  }
  if (error instanceof CredentialStorageError) {
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({
      error: failure.message,
      code: failure.code,
    });
    return;
  }
  if (error instanceof ProviderUpstreamError) {
    const status = error.httpStatus === 401 || error.httpStatus === 403 ? 403 : error.httpStatus === 429 ? 429 : 502;
    res.status(status).json({
      error: error.message,
      code: error.code,
      provider: error.provider,
    });
    return;
  }
  res.status(502).json({
    error: fallbackMsg,
    code: 'PROVIDER_REQUEST_FAILED',
  });
}

async function handleProviderFailureBookkeeping(
  userId: number,
  provider: ProviderId,
  model: string,
  capability: ProviderCapabilityId,
  err: unknown,
  meta?: { characterCount?: number; language?: string },
) {
  const errorCode =
    err instanceof ProviderUpstreamError
      ? err.code
      : err instanceof CredentialStorageError
        ? err.code
        : 'PROVIDER_REQUEST_FAILED';

  if (err instanceof ProviderUpstreamError && (err.httpStatus === 401 || err.httpStatus === 403)) {
    await recordProviderValidation(userId, provider, false).catch(() => {});
  }

  await recordByokUsageEvent({
    userId,
    provider,
    model,
    capability,
    status: 'error',
    errorCode,
    characterCount: meta?.characterCount ?? 0,
    language: meta?.language ?? '',
  });
}

function stripCreditsField<T extends { creditsUsed?: unknown }>(row: T): Omit<T, 'creditsUsed'> {
  const { creditsUsed: _removed, ...rest } = row;
  return rest;
}

app.get('/api/health', (_req, res) => {
  const storage = getEncryptionStorageStatus();
  res.json({
    status: 'ok',
    service: 'audioverse-ai',
    architecture: 'byok',
    credentialStorageConfigured: storage.configured,
    credentialStorageMode: storage.mode,
  });
});

app.get('/api/providers/capabilities', (_req, res) => {
  const storage = getEncryptionStorageStatus();
  res.json({
    providers: PROVIDER_REGISTRY,
    capabilities: ALL_CAPABILITIES,
    storage: {
      configured: storage.configured,
      mode: storage.mode,
      activeKeyVersion: storage.activeKeyVersion,
      code: storage.code ?? null,
    },
  });
});

async function syncAuthenticatedUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? `${uid}@audioverse.local`;
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  const photoUrl = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;
  return getOrCreateUser({
    uid,
    email,
    emailVerified: req.user!.email_verified === true,
    displayName,
    photoUrl,
    sourcePath: extractRefererPath(req),
  });
}

app.get('/api/studio/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const [dashboard, connections, preferences] = await Promise.all([
      getDashboardData(user),
      listProviderConnections(user.id),
      getProviderPreferences(user.id),
    ]);
    res.json({
      ...dashboard,
      providerConnections: connections,
      providerPreferences: preferences,
    });
  } catch (error: unknown) {
    console.error('Bootstrap error:', error);
    const message = error instanceof Error ? error.message : 'Failed to load studio';
    res.status(500).json({ error: message });
  }
});

/* ==================== PROVIDER CONNECTIONS & ROUTING PREFERENCES ==================== */

app.get('/api/settings/provider-connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const storage = getEncryptionStorageStatus();
    const [connections, preferences] = await Promise.all([
      listProviderConnections(user.id),
      getProviderPreferences(user.id),
    ]);
    res.json({
      connections,
      preferences,
      storage: {
        configured: storage.configured,
        mode: storage.mode,
        activeKeyVersion: storage.activeKeyVersion,
        code: storage.code ?? null,
      },
    });
  } catch {
    res.status(500).json({ error: 'Unable to load provider connections.' });
  }
});

app.post('/api/settings/provider-connections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const rate = checkRateLimit(`provider_key:${user.uid}`, 10, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many connection attempts. Please wait and try again.' });
      return;
    }

    const storage = getEncryptionStorageStatus();
    if (!storage.configured) {
      const failure = credentialStorageFailure(
        new CredentialStorageError(storage.code ?? 'ENCRYPTION_KEY_MISSING'),
      );
      res.status(failure.status).json({ error: failure.message, code: failure.code });
      return;
    }

    const { provider, apiKey } = req.body ?? {};
    if (!isValidProviderId(provider) || typeof apiKey !== 'string' || apiKey.trim().length < 12 || apiKey.length > 512) {
      res.status(400).json({ error: 'Choose a supported provider and enter a valid API key.' });
      return;
    }

    let valid: boolean;
    try {
      valid = await validateProviderKey(provider, apiKey.trim());
    } catch {
      res.status(502).json({
        error: `${PROVIDER_REGISTRY[provider].name} could not be reached right now. Try again shortly.`,
      });
      return;
    }
    if (!valid) {
      res.status(400).json({
        error: `${PROVIDER_REGISTRY[provider].name} rejected this API key. Check the key and permissions.`,
      });
      return;
    }

    const connection = await saveProviderConnection(user.id, provider, apiKey.trim());
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, connection });
  } catch (error) {
    const failure = credentialStorageFailure(error);
    console.error(
      'Provider credential persistence failed:',
      error instanceof CredentialStorageError ? error.code : 'DATABASE_UNAVAILABLE',
    );
    res.status(failure.status).json({ error: failure.message, code: failure.code });
  }
});

app.post('/api/settings/provider-connections/test', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const { provider } = req.body ?? {};
    if (!isValidProviderId(provider)) {
      res.status(400).json({ error: 'Choose a supported provider.' });
      return;
    }

    const key = await getProviderKey(user.id, provider);
    if (!key) {
      res.status(404).json({ error: 'No saved connection exists for this provider.' });
      return;
    }

    const rate = checkRateLimit(`provider_test:${user.uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many connection tests. Please wait and try again.' });
      return;
    }

    let valid: boolean;
    try {
      valid = await validateProviderKey(provider, key);
    } catch {
      res.status(502).json({
        error: `${PROVIDER_REGISTRY[provider].name} is temporarily unreachable. Try again shortly.`,
      });
      return;
    }

    await recordProviderValidation(user.id, provider, valid);
    res.setHeader('Cache-Control', 'no-store');
    if (!valid) {
      res.status(400).json({
        error: `${PROVIDER_REGISTRY[provider].name} rejected the saved key. Please replace it.`,
      });
      return;
    }
    res.json({ success: true, message: `${PROVIDER_REGISTRY[provider].name} connection verified.` });
  } catch (error) {
    if (error instanceof CredentialStorageError) {
      console.error('Provider credential decryption failed:', error.code);
      const failure = credentialStorageFailure(error);
      res.status(failure.status).json({ error: failure.message, code: failure.code });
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
    if (!isValidProviderId(req.params.provider)) {
      res.status(400).json({ error: 'Unsupported provider.' });
      return;
    }
    await deleteProviderConnection(user.id, req.params.provider);
    if (req.params.provider === 'gemini') {
      await removeUserAiConnection(user.id).catch(() => {});
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Unable to remove provider connection.' });
  }
});

app.get('/api/settings/provider-preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.json({ preferences: await getProviderPreferences(user.id) });
  } catch {
    res.status(500).json({ error: 'Unable to load routing preferences.' });
  }
});

app.put('/api/settings/provider-preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid provider preferences payload.' });
      return;
    }
    const { defaultProvider, providerPriority, featurePreferences } = req.body as Record<string, unknown>;
    if (
      defaultProvider !== undefined &&
      defaultProvider !== null &&
      defaultProvider !== '' &&
      !isValidProviderId(defaultProvider)
    ) {
      res.status(400).json({ error: 'Invalid defaultProvider.' });
      return;
    }
    if (providerPriority !== undefined && !Array.isArray(providerPriority)) {
      res.status(400).json({ error: 'providerPriority must be an array.' });
      return;
    }
    if (
      featurePreferences !== undefined &&
      (typeof featurePreferences !== 'object' || featurePreferences === null || Array.isArray(featurePreferences))
    ) {
      res.status(400).json({ error: 'featurePreferences must be an object.' });
      return;
    }

    const saved = await saveProviderPreferences(user.id, {
      defaultProvider: (defaultProvider ?? null) as ProviderId | null,
      providerPriority: providerPriority as ProviderId[] | undefined,
      featurePreferences: featurePreferences as Partial<Record<ProviderCapabilityId, ProviderId>> | undefined,
    });
    res.json({ success: true, preferences: saved });
  } catch {
    res.status(500).json({ error: 'Unable to save routing preferences.' });
  }
});

// Legacy single-provider Gemini settings routes kept strictly synchronized with BYOK storage
app.get('/api/settings/ai-connection', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const conn = await getUserAiConnection(user.id);
    res.json(conn);
  } catch (error: unknown) {
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message, code: failure.code });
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

    const storage = getEncryptionStorageStatus();
    if (!storage.configured) {
      const failure = credentialStorageFailure(
        new CredentialStorageError(storage.code ?? 'ENCRYPTION_KEY_MISSING'),
      );
      res.status(failure.status).json({ error: failure.message, code: failure.code });
      return;
    }

    const { apiKey } = req.body ?? {};
    if (typeof apiKey !== 'string' || !apiKey.trim() || apiKey.trim().length < 20 || apiKey.length > 512) {
      res.status(400).json({ error: 'Valid Gemini API key is required.' });
      return;
    }

    const trimmedKey = apiKey.trim();
    let valid = false;
    try {
      valid = await validateProviderKey('gemini', trimmedKey);
    } catch {
      res.status(502).json({ error: 'Google Gemini could not be reached right now.' });
      return;
    }
    if (!valid) {
      res.status(400).json({ error: 'Gemini could not verify this API key. Check it and try again.' });
      return;
    }

    await saveProviderConnection(user.id, 'gemini', trimmedKey);
    const saved = await saveUserApiKeyConnection(user.id, trimmedKey);
    res.json({ success: true, ...saved });
  } catch (error: unknown) {
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message, code: failure.code });
  }
});

app.post('/api/settings/gemini-key/test', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    const rate = checkRateLimit(`gemini_test:${user.uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many connection tests. Please wait and try again.' });
      return;
    }

    const { apiKey } = req.body ?? {};
    if (apiKey !== undefined && typeof apiKey !== 'string') {
      res.status(400).json({ error: 'Invalid API key format.' });
      return;
    }
    const targetKey =
      typeof apiKey === 'string' && apiKey.trim()
        ? apiKey.trim()
        : (await getProviderKey(user.id, 'gemini')) || (await getDecryptedApiKeyForUser(user.id));

    if (!targetKey) {
      res.status(400).json({ error: 'No connected Gemini API key found to test.' });
      return;
    }

    const valid = await validateProviderKey('gemini', targetKey);
    await recordProviderValidation(user.id, 'gemini', valid).catch(() => {});
    if (!valid) {
      res.status(400).json({ error: 'Google Gemini rejected this API key.' });
      return;
    }
    res.json({ success: true, message: 'Gemini connection verified.' });
  } catch (error: unknown) {
    if (error instanceof CredentialStorageError) {
      const failure = credentialStorageFailure(error);
      res.status(failure.status).json({ error: failure.message, code: failure.code });
      return;
    }
    res.status(502).json({ error: 'Gemini could not verify the API key. Check it and try again.' });
  }
});

app.delete('/api/settings/ai-connection', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    res.setHeader('Cache-Control', 'no-store');
    await deleteProviderConnection(user.id, 'gemini').catch(() => {});
    const cleared = await removeUserAiConnection(user.id);
    res.json({ success: true, ...cleared });
  } catch (error: unknown) {
    const failure = credentialStorageFailure(error);
    res.status(failure.status).json({ error: failure.message, code: failure.code });
  }
});

/* ==================== BYOK USAGE TELEMETRY & CONVERSION ==================== */

app.get('/api/usage/byok', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const tf = req.query['timeframe'];
    const timeframe: UsageTimeframe =
      tf === '7d' || tf === '30d' || tf === '90d' || tf === '12m' ? tf : '30d';
    const provParam = req.query['provider'];
    const provider =
      typeof provParam === 'string' && isValidProviderId(provParam) ? provParam : 'all';
    const capParam = typeof req.query['capability'] === 'string' ? req.query['capability'] : 'all';

    const summary = await getByokUsageSummary(user.id, {
      timeframe,
      provider,
      capability: capParam === 'all' ? 'all' : (capParam as ProviderCapabilityId),
    });
    res.json(summary);
  } catch {
    res.status(500).json({ error: 'Failed to load BYOK usage telemetry.' });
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
      creditsUsed: 0,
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

/* ==================== STRICT BYOK AI GENERATION ENDPOINTS ==================== */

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

    const {
      text,
      targetLanguage = 'hi-IN',
      action = 'transliterate',
      context = '',
      provider: requestedProvider,
      model: requestedModel,
    } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 2500) {
      res.status(400).json({ error: 'Input text must be between 2 and 2,500 characters.' });
      return;
    }

    const validLang = ALLOWED_LANGUAGES.has(targetLanguage) ? targetLanguage : 'hi-IN';
    const validAction = action === 'code_switch' || action === 'draft' ? action : 'transliterate';
    const cleanText = text.trim();
    const charCount = countGraphemes(cleanText);

    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability: 'script_prepare',
      requestedProvider,
      requestedModel,
    });

    try {
      const result =
        route.provider === 'openai'
          ? await prepareIndianScriptWithOpenAi(route.apiKey, {
              text: cleanText,
              targetLanguage: validLang,
              action: validAction,
              context: typeof context === 'string' ? context.slice(0, 300) : '',
              model: route.model,
            })
          : await prepareIndianScriptWithGemini(route.apiKey, {
              text: cleanText,
              targetLanguage: validLang,
              action: validAction,
              context: typeof context === 'string' ? context.slice(0, 300) : '',
              model: route.model,
            });

      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: result.modelUsed,
          capability: 'script_prepare',
          status: 'success',
          characterCount: charCount,
          inputTokens: result.usage?.inputTokens,
          outputTokens: result.usage?.outputTokens,
          totalTokens: result.usage?.totalTokens,
          language: validLang,
        }),
      ]);

      res.json({
        resultText: result.resultText,
        notes: result.notes,
        provider: route.provider,
        modelUsed: result.modelUsed,
        routeSource: route.source,
      });
    } catch (aiErr) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        'script_prepare',
        aiErr,
        { characterCount: charCount, language: validLang },
      );
      sendAiRouteError(res, aiErr, 'Failed to prepare script with your connected AI provider.');
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve AI provider for script assistant.');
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
      provider: requestedProvider,
      model: requestedModel,
    } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 4000) {
      res.status(400).json({ error: 'Script text must be between 2 and 4,000 characters.' });
      return;
    }
    if (typeof voice !== 'string' || (!ALLOWED_VOICES.has(voice) && voice.length < 2)) {
      res.status(400).json({ error: 'Invalid voice selection.' });
      return;
    }
    if (secondaryVoice && !ALLOWED_VOICES.has(secondaryVoice)) {
      res.status(400).json({ error: 'Invalid secondary voice selection.' });
      return;
    }

    const cleanLanguage = ALLOWED_LANGUAGES.has(language) ? language : 'en-IN';
    const cleanText = text.trim();
    const characterCount = countGraphemes(cleanText);
    const capability: ProviderCapabilityId =
      mode === 'dialogue' ? 'dialogue' : useVoiceDesignModel ? 'voice_design' : 'tts';

    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability,
      requestedProvider,
      requestedModel,
    });

    try {
      let ttsResult: {
        audioBase64: string;
        durationSec: number;
        modelUsed: string;
        languageUsed?: string;
        mimeType?: string;
        fallbackNotice?: string;
        usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
      };

      if (route.provider === 'openai') {
        ttsResult = {
          ...(await generateSpeechWithOpenAi(route.apiKey, {
            text: cleanText,
            voice,
            model: route.model,
            stylePrompt: typeof stylePrompt === 'string' ? stylePrompt : '',
          })),
          languageUsed: cleanLanguage,
        };
      } else if (route.provider === 'elevenlabs') {
        ttsResult = {
          ...(await generateSpeechWithElevenLabs(route.apiKey, {
            text: cleanText,
            model: route.model,
          })),
          languageUsed: cleanLanguage,
        };
      } else {
        ttsResult = await generateSpeechWithGemini(route.apiKey, {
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
          model: route.model,
        });
      }

      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: ttsResult.modelUsed,
          capability,
          status: 'success',
          characterCount,
          durationSec: ttsResult.durationSec,
          inputTokens: ttsResult.usage?.inputTokens,
          outputTokens: ttsResult.usage?.outputTokens,
          totalTokens: ttsResult.usage?.totalTokens,
          language: cleanLanguage,
          metadata: { isPreview: Boolean(isPreview), voice },
        }),
      ]);

      if (isPreview) {
        res.json({
          preview: true,
          audioBase64: ttsResult.audioBase64,
          durationSec: ttsResult.durationSec,
          provider: route.provider,
          modelUsed: ttsResult.modelUsed,
          routeSource: route.source,
          characterCount,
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
        format: route.provider === 'elevenlabs' ? 'mp3' : 'wav',
        durationSec: ttsResult.durationSec,
        creditsUsed: 0,
        audioBase64: ttsResult.audioBase64,
        metadataJson: JSON.stringify({
          provider: route.provider,
          model: ttsResult.modelUsed,
          mode,
          characterCount,
          languageUsed: ttsResult.languageUsed,
          fallbackNotice: ttsResult.fallbackNotice,
        }),
      });

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'tts',
        language: cleanLanguage,
        creditsUsed: 0,
        sourcePath: extractRefererPath(req),
        metadata: { mode, voice, provider: route.provider, model: ttsResult.modelUsed },
      });

      res.json({
        generation: stripCreditsField(saved),
        provider: route.provider,
        modelUsed: ttsResult.modelUsed,
        routeSource: route.source,
        characterCount,
        fallbackNotice: ttsResult.fallbackNotice,
      });
    } catch (aiError: unknown) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        capability,
        aiError,
        { characterCount, language: cleanLanguage },
      );
      sendAiRouteError(
        res,
        aiError,
        `${PROVIDER_REGISTRY[route.provider].name} speech generation failed. Check your connection and try again.`,
      );
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve speech provider.');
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

    const {
      prompt,
      category = 'Cinematic',
      durationSec = 3,
      provider: requestedProvider,
      model: requestedModel,
    } = req.body ?? {};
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

    const cleanPrompt = prompt.trim();
    const charCount = countGraphemes(cleanPrompt);
    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability: 'sfx',
      requestedProvider,
      requestedModel,
    });

    try {
      const outcome =
        route.provider === 'openai'
          ? await generateSfxRecipeWithOpenAi(route.apiKey, {
              prompt: cleanPrompt,
              category: validCategory,
              durationSec: numericDuration,
              model: route.model,
            })
          : await generateSfxRecipeWithGemini(route.apiKey, {
              prompt: cleanPrompt,
              category: validCategory,
              durationSec: numericDuration,
              model: route.model,
            });

      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: outcome.modelUsed,
          capability: 'sfx',
          status: 'success',
          characterCount: charCount,
          durationSec: numericDuration,
          inputTokens: outcome.usage?.inputTokens,
          outputTokens: outcome.usage?.outputTokens,
          totalTokens: outcome.usage?.totalTokens,
        }),
      ]);

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'sfx',
        language: 'en-IN',
        creditsUsed: 0,
        sourcePath: extractRefererPath(req),
        metadata: { category: validCategory, durationSec: numericDuration, provider: route.provider },
      });

      res.json({
        recipe: outcome.recipe,
        provider: route.provider,
        modelUsed: outcome.modelUsed,
        routeSource: route.source,
      });
    } catch (aiError: unknown) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        'sfx',
        aiError,
        { characterCount: charCount },
      );
      sendAiRouteError(
        res,
        aiError,
        `${PROVIDER_REGISTRY[route.provider].name} could not design the sound synthesis recipe.`,
      );
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve provider for Sound Effects.');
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

    const {
      audioBase64,
      mimeType = 'audio/wav',
      includeTimestamps = true,
      languageHint = '',
      provider: requestedProvider,
      model: requestedModel,
    } = req.body ?? {};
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

    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability: 'transcription',
      requestedProvider,
      requestedModel,
    });

    try {
      const result =
        route.provider === 'openai'
          ? await transcribeAudioWithOpenAi(route.apiKey, {
              audioBase64,
              mimeType: safeMime,
              model: route.model,
            })
          : await transcribeAudioWithGemini(route.apiKey, {
              audioBase64,
              mimeType: safeMime,
              includeTimestamps: Boolean(includeTimestamps),
              languageHint: typeof languageHint === 'string' ? languageHint.slice(0, 80) : '',
              model: route.model,
            });

      const outChars = countGraphemes(result.transcript);
      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: result.modelUsed,
          capability: 'transcription',
          status: 'success',
          characterCount: outChars,
          inputTokens: 'usage' in result ? result.usage?.inputTokens : undefined,
          outputTokens: 'usage' in result ? result.usage?.outputTokens : undefined,
          totalTokens: 'usage' in result ? result.usage?.totalTokens : undefined,
          language: typeof languageHint === 'string' ? languageHint.slice(0, 24) : '',
        }),
      ]);

      void recordConversionEvent({
        userId: user.id,
        eventType: 'generation_success',
        toolId: 'audio_transcription',
        language: typeof languageHint === 'string' && languageHint ? languageHint : 'en-IN',
        creditsUsed: 0,
        sourcePath: extractRefererPath(req),
        metadata: { provider: route.provider, model: result.modelUsed },
      });

      res.json({
        transcript: result.transcript,
        provider: route.provider,
        modelUsed: result.modelUsed,
        routeSource: route.source,
      });
    } catch (aiError: unknown) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        'transcription',
        aiError,
        { language: typeof languageHint === 'string' ? languageHint.slice(0, 24) : '' },
      );
      sendAiRouteError(
        res,
        aiError,
        `${PROVIDER_REGISTRY[route.provider].name} transcription failed. Check your connection and try again.`,
      );
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve transcription provider.');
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

    const {
      text,
      targetLanguage = 'hi-IN',
      tone = 'Natural studio delivery',
      provider: requestedProvider,
      model: requestedModel,
    } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 4000) {
      res.status(400).json({ error: 'Source text must be between 2 and 4,000 characters.' });
      return;
    }
    const validLang = ALLOWED_LANGUAGES.has(targetLanguage) ? targetLanguage : 'hi-IN';
    const cleanText = text.trim();
    const charCount = countGraphemes(cleanText);

    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability: 'translation',
      requestedProvider,
      requestedModel,
    });

    try {
      const result =
        route.provider === 'openai'
          ? await translateScriptWithOpenAi(route.apiKey, {
              text: cleanText,
              targetLanguage: validLang,
              tone: typeof tone === 'string' ? tone.slice(0, 120) : 'Natural studio delivery',
              model: route.model,
            })
          : await translateScriptWithGemini(route.apiKey, {
              text: cleanText,
              targetLanguage: validLang,
              tone: typeof tone === 'string' ? tone.slice(0, 120) : 'Natural studio delivery',
              model: route.model,
            });

      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: result.modelUsed,
          capability: 'translation',
          status: 'success',
          characterCount: charCount,
          inputTokens: result.usage?.inputTokens,
          outputTokens: result.usage?.outputTokens,
          totalTokens: result.usage?.totalTokens,
          language: validLang,
        }),
      ]);

      res.json({
        translatedText: result.translatedText,
        adaptationNotes: result.adaptationNotes,
        provider: route.provider,
        modelUsed: result.modelUsed,
        routeSource: route.source,
      });
    } catch (aiErr) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        'translation',
        aiErr,
        { characterCount: charCount, language: validLang },
      );
      sendAiRouteError(res, aiErr, 'Failed to translate script.');
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve translation provider.');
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
      provider: requestedProvider,
      model: requestedModel,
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
    const cleanTopic = topic.trim();

    const route = await resolveByokProviderRoute({
      userId: user.id,
      capability: 'creative_script',
      requestedProvider,
      requestedModel,
    });

    try {
      const draft =
        route.provider === 'openai'
          ? await generateCreativeScriptWithOpenAi(route.apiKey, {
              format: validFormat,
              topic: cleanTopic,
              language: validLang,
              tone: typeof tone === 'string' ? tone.slice(0, 100) : 'Engaging and clear',
              durationSec: Number(durationSec) || 30,
              hostOne: typeof hostOne === 'string' ? hostOne.slice(0, 30) : 'Ananya',
              hostTwo: typeof hostTwo === 'string' ? hostTwo.slice(0, 30) : 'Aarav',
              model: route.model,
            })
          : await generateCreativeScriptWithGemini(route.apiKey, {
              format: validFormat,
              topic: cleanTopic,
              language: validLang,
              tone: typeof tone === 'string' ? tone.slice(0, 100) : 'Engaging and clear',
              durationSec: Number(durationSec) || 30,
              hostOne: typeof hostOne === 'string' ? hostOne.slice(0, 30) : 'Ananya',
              hostTwo: typeof hostTwo === 'string' ? hostTwo.slice(0, 30) : 'Aarav',
              model: route.model,
            });

      const outChars = countGraphemes(draft.script);
      await Promise.all([
        touchProviderLastUsed(user.id, route.provider),
        recordByokUsageEvent({
          userId: user.id,
          provider: route.provider,
          model: draft.modelUsed,
          capability: 'creative_script',
          status: 'success',
          characterCount: outChars,
          inputTokens: draft.usage?.inputTokens,
          outputTokens: draft.usage?.outputTokens,
          totalTokens: draft.usage?.totalTokens,
          language: validLang,
        }),
      ]);

      res.json({
        title: draft.title,
        script: draft.script,
        deliveryNotes: draft.deliveryNotes,
        provider: route.provider,
        modelUsed: draft.modelUsed,
        routeSource: route.source,
      });
    } catch (aiErr) {
      await handleProviderFailureBookkeeping(
        user.id,
        route.provider,
        route.model,
        'creative_script',
        aiErr,
        { characterCount: countGraphemes(cleanTopic), language: validLang },
      );
      sendAiRouteError(res, aiErr, 'Failed to generate creative script.');
    }
  } catch (error: unknown) {
    sendAiRouteError(res, error, 'Unable to resolve provider for creative scriptwriter.');
  }
});

/* ==================== STUDIO LIBRARY, PROJECTS, VOICES ==================== */

app.post('/api/generations/save-audio', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const {
      type,
      title,
      prompt,
      category = '',
      durationSec = 0,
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
      creditsUsed: 0,
      audioBase64,
      metadataJson: typeof metadataJson === 'string' ? metadataJson.slice(0, 4000) : '{}',
    });

    void recordConversionEvent({
      userId: user.id,
      eventType: 'generation_success',
      toolId: type,
      language: 'en-IN',
      creditsUsed: 0,
      sourcePath: extractRefererPath(req),
      metadata: { category: typeof category === 'string' ? category : '' },
    });

    res.json({ generation: stripCreditsField(saved) });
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
    res.json({ generations: list.map(stripCreditsField) });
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
    res.json({ generation: stripCreditsField(updated) });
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

app.patch('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await syncAuthenticatedUser(req);
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const { title, description, category } = req.body ?? {};
    if (title !== undefined && (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 100)) {
      res.status(400).json({ error: 'Project title must be 2 to 100 characters.' });
      return;
    }
    const validCategory =
      category !== undefined && ALLOWED_PROJECT_CATEGORIES.has(category) ? category : undefined;
    const updated = await updateProjectForUser({
      userId: user.id,
      projectId: id,
      title: typeof title === 'string' ? title : undefined,
      description: typeof description === 'string' ? description : undefined,
      category: validCategory,
    });
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error: unknown) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project.' });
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
    const storage = getEncryptionStorageStatus();
    res.json({
      ...overview,
      storage,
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

app.post('/api/admin/credits', requireAuth, async (_req: AuthRequest, res) => {
  res.status(410).json({
    error: 'The credit billing system has been retired. AUDIOVERSE AI operates strictly in BYOK mode.',
    code: 'CREDITS_RETIRED',
  });
});

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.', code: 'PAYLOAD_TOO_LARGE' });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.', code: 'INVALID_JSON' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.', code: 'INTERNAL_ERROR' });
  });

  return app;
}

export const app = createStudioApp();

function isNonHtmlAssetPath(reqPath: string): boolean {
  if (reqPath.startsWith('/api/') || reqPath.startsWith('/@') || reqPath.startsWith('/src/')) {
    return true;
  }
  return /\.[a-zA-Z0-9]{1,8}$/.test(reqPath) && !reqPath.endsWith('.html');
}

async function startServer(targetApp: express.Express) {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: 'custom',
    });
    if (disableHmr) {
      targetApp.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay {}
`);
      });
    }
    targetApp.use(vite.middlewares);

    targetApp.get('*', async (req, res, next) => {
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
    targetApp.use(express.static(distDir, { index: false }));
    targetApp.get('*', (req, res, next) => {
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
  const storageStatus = defaultGetEncryptionStorageStatus();
  targetApp.listen(port, '0.0.0.0', () => {
    console.log(
      `AUDIOVERSE AI server listening on http://0.0.0.0:${port} (credentialStorage=${storageStatus.configured ? storageStatus.mode : `unconfigured:${storageStatus.code ?? 'UNKNOWN'}`})`,
    );
  });
}

function isDirectServerEntrypoint(): boolean {
  if (!process.argv[1]) return false;
  try {
    return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
  } catch {
    return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
  }
}

if (isDirectServerEntrypoint() && process.env.AUDIOVERSE_NO_LISTEN !== '1') {
  startServer(app).catch((err) => {
    console.error('Failed to start AUDIOVERSE AI server:', err);
    process.exit(1);
  });
}
