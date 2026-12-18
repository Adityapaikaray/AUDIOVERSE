import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countGraphemes,
  getCompatibleProvidersForCapability,
  isProviderCapabilitySupported,
} from '../src/server/provider-registry.ts';
import {
  ProviderRoutingError,
  resolveByokProviderRoute,
  type RoutingDependencies,
} from '../src/server/provider-router.ts';
import type { ProviderId } from '../src/server/provider-registry.ts';
import type { ProviderPreferencesData } from '../src/db/provider-preferences.ts';

function buildMockDeps(options: {
  keys?: Partial<Record<ProviderId, { apiKey: string; connectionStatus: 'connected' | 'attention' }>>;
  legacyGeminiKey?: string | null;
  prefs?: Partial<ProviderPreferencesData>;
}): RoutingDependencies {
  const keys = options.keys ?? {};
  const connections = (Object.entries(keys) as Array<
    [ProviderId, { apiKey: string; connectionStatus: 'connected' | 'attention' }]
  >).map(([provider, val]) => ({
    provider,
    maskedKey: `${val.apiKey.slice(0, 4)}••••`,
    connectionStatus: val.connectionStatus,
    encryptionKeyVersion: 'env-v1',
    lastValidatedAt: null,
    lastUsedAt: null,
    updatedAt: new Date().toISOString(),
  }));

  const prefs: ProviderPreferencesData = {
    defaultProvider: options.prefs?.defaultProvider ?? null,
    providerPriority: options.prefs?.providerPriority ?? ['gemini', 'openai', 'elevenlabs'],
    featurePreferences: options.prefs?.featurePreferences ?? {},
    updatedAt: null,
  };

  return {
    loadConnections: async () => connections,
    loadPreferences: async () => prefs,
    loadKeyRecord: async (_userId, provider) => keys[provider] ?? null,
    loadLegacyGeminiKey: async () => options.legacyGeminiKey ?? null,
  };
}

test('explicit provider wins over preferences when supported and connected', async () => {
  const deps = buildMockDeps({
    keys: {
      gemini: { apiKey: 'AIzaGeminiKey', connectionStatus: 'connected' },
      elevenlabs: { apiKey: 'sk_elevenKey', connectionStatus: 'connected' },
    },
    prefs: {
      defaultProvider: 'gemini',
      featurePreferences: { tts: 'gemini' },
    },
  });

  const route = await resolveByokProviderRoute(
    {
      userId: 10,
      capability: 'tts',
      requestedProvider: 'elevenlabs',
      requestedModel: 'eleven_flash_v2_5',
    },
    deps,
  );

  assert.equal(route.provider, 'elevenlabs');
  assert.equal(route.model, 'eleven_flash_v2_5');
  assert.equal(route.apiKey, 'sk_elevenKey');
  assert.equal(route.source, 'explicit');
});

test('explicit provider NEVER silently falls back when capability is unsupported', async () => {
  const deps = buildMockDeps({
    keys: {
      gemini: { apiKey: 'AIzaGeminiKey', connectionStatus: 'connected' },
      elevenlabs: { apiKey: 'sk_elevenKey', connectionStatus: 'connected' },
    },
  });

  await assert.rejects(
    resolveByokProviderRoute(
      {
        userId: 10,
        capability: 'dialogue',
        requestedProvider: 'elevenlabs',
      },
      deps,
    ),
    (err: unknown) =>
      err instanceof ProviderRoutingError &&
      err.code === 'CAPABILITY_UNSUPPORTED' &&
      err.details?.compatibleProviders?.includes('gemini'),
  );
});

test('explicit provider NEVER silently falls back when key needs attention', async () => {
  const deps = buildMockDeps({
    keys: {
      gemini: { apiKey: 'AIzaGeminiKey', connectionStatus: 'connected' },
      openai: { apiKey: 'sk-openai-revoked', connectionStatus: 'attention' },
    },
  });

  await assert.rejects(
    resolveByokProviderRoute(
      {
        userId: 10,
        capability: 'tts',
        requestedProvider: 'openai',
      },
      deps,
    ),
    (err: unknown) =>
      err instanceof ProviderRoutingError &&
      err.code === 'CONNECTION_NEEDS_ATTENTION' &&
      err.status === 403,
  );
});

test('follows deterministic priority: featurePreferences -> defaultProvider -> providerPriority', async () => {
  const deps = buildMockDeps({
    keys: {
      gemini: { apiKey: 'AIzaGeminiKey', connectionStatus: 'connected' },
      openai: { apiKey: 'sk-openai-key', connectionStatus: 'connected' },
      elevenlabs: { apiKey: 'sk_elevenKey', connectionStatus: 'connected' },
    },
    prefs: {
      featurePreferences: { transcription: 'openai' },
      defaultProvider: 'elevenlabs',
      providerPriority: ['gemini', 'openai', 'elevenlabs'],
    },
  });

  // Feature preference overrides defaultProvider and priority
  const transcriptionRoute = await resolveByokProviderRoute(
    { userId: 10, capability: 'transcription' },
    deps,
  );
  assert.equal(transcriptionRoute.provider, 'openai');
  assert.equal(transcriptionRoute.source, 'feature_preference');

  // When no feature preference is set, defaultProvider applies if supported (tts -> elevenlabs)
  const ttsRoute = await resolveByokProviderRoute({ userId: 10, capability: 'tts' }, deps);
  assert.equal(ttsRoute.provider, 'elevenlabs');
  assert.equal(ttsRoute.source, 'default_provider');

  // When defaultProvider does not support capability (sfx doesn't support elevenlabs), falls through to providerPriority (gemini)
  const sfxRoute = await resolveByokProviderRoute({ userId: 10, capability: 'sfx' }, deps);
  assert.equal(sfxRoute.provider, 'gemini');
  assert.equal(sfxRoute.source, 'priority_order');
});

test('throws CONNECTION_REQUIRED when no compatible provider key is connected', async () => {
  const deps = buildMockDeps({
    keys: {
      elevenlabs: { apiKey: 'sk_elevenKey', connectionStatus: 'connected' },
    },
  });

  await assert.rejects(
    resolveByokProviderRoute({ userId: 10, capability: 'transcription' }, deps),
    (err: unknown) =>
      err instanceof ProviderRoutingError &&
      err.code === 'CONNECTION_REQUIRED' &&
      err.status === 403 &&
      err.details?.compatibleProviders?.includes('gemini') &&
      err.details?.compatibleProviders?.includes('openai'),
  );
});

test('uses legacy encrypted Gemini connection seamlessly when no unified Gemini row exists', async () => {
  const deps = buildMockDeps({
    legacyGeminiKey: 'AIzaLegacyEncryptedGeminiKey',
  });

  const route = await resolveByokProviderRoute({ userId: 10, capability: 'dialogue' }, deps);
  assert.equal(route.provider, 'gemini');
  assert.equal(route.apiKey, 'AIzaLegacyEncryptedGeminiKey');
  assert.equal(route.source, 'legacy_gemini');
});

test('provider capability matrix accurately classifies supported vs unsupported features', () => {
  assert.equal(isProviderCapabilitySupported('gemini', 'tts'), true);
  assert.equal(isProviderCapabilitySupported('gemini', 'dialogue'), true);
  assert.equal(isProviderCapabilitySupported('gemini', 'music'), false);
  assert.equal(isProviderCapabilitySupported('openai', 'transcription'), true);
  assert.equal(isProviderCapabilitySupported('openai', 'dialogue'), false);
  assert.equal(isProviderCapabilitySupported('elevenlabs', 'tts'), true);
  assert.equal(isProviderCapabilitySupported('elevenlabs', 'sfx'), false);
  assert.deepEqual(getCompatibleProvidersForCapability('dialogue'), ['gemini']);
});

test('countGraphemes counts visible Unicode grapheme clusters across Indian scripts accurately', () => {
  // Hindi with matra + conjuncts: "नमस्ते" = न (1), म (2), स्ते (3? wait: स + ् + त + े -> स् + ते): Intl.Segmenter counts visible clusters
  const hindi = 'नमस्ते';
  const odia = 'ଓଡ଼ିଆ';
  const emoji = '👩‍💻🎙️';

  assert.ok(countGraphemes(hindi) < hindi.length, 'Conjunct/matra clusters should be <= UTF-16 code units');
  assert.ok(countGraphemes(odia) <= odia.length);
  assert.equal(countGraphemes(emoji), 2);
  assert.equal(countGraphemes(''), 0);
});
