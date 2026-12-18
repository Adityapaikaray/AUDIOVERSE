import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { userProviderPreferences } from './schema.ts';
import {
  ALL_PROVIDER_IDS,
  isValidProviderId,
  type ProviderCapabilityId,
  type ProviderId,
} from '../server/provider-registry.ts';

export interface ProviderPreferencesData {
  defaultProvider: ProviderId | null;
  providerPriority: ProviderId[];
  featurePreferences: Partial<Record<ProviderCapabilityId, ProviderId>>;
  updatedAt: string | null;
}

const VALID_CAPABILITIES = new Set<ProviderCapabilityId>([
  'tts',
  'dialogue',
  'speech_to_speech',
  'voice_cloning',
  'voice_design',
  'sfx',
  'music',
  'transcription',
  'translation',
  'creative_script',
  'script_prepare',
]);

function normalizePriority(raw: unknown): ProviderId[] {
  const input = Array.isArray(raw) ? raw.filter(isValidProviderId) : [];
  const deduped: ProviderId[] = [];
  for (const id of input) {
    if (!deduped.includes(id)) deduped.push(id);
  }
  for (const id of ALL_PROVIDER_IDS) {
    if (!deduped.includes(id)) deduped.push(id);
  }
  return deduped;
}

function normalizeFeaturePreferences(
  raw: unknown,
): Partial<Record<ProviderCapabilityId, ProviderId>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Partial<Record<ProviderCapabilityId, ProviderId>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_CAPABILITIES.has(key as ProviderCapabilityId) && isValidProviderId(val)) {
      result[key as ProviderCapabilityId] = val;
    }
  }
  return result;
}

export async function getProviderPreferences(userId: number): Promise<ProviderPreferencesData> {
  const rows = await db
    .select()
    .from(userProviderPreferences)
    .where(eq(userProviderPreferences.userId, userId))
    .limit(1);

  if (rows.length === 0) {
    return {
      defaultProvider: null,
      providerPriority: [...ALL_PROVIDER_IDS],
      featurePreferences: {},
      updatedAt: null,
    };
  }

  const row = rows[0];
  let parsedPriority: unknown = [];
  let parsedFeatures: unknown = {};
  try {
    parsedPriority = JSON.parse(row.providerPriorityJson);
  } catch {
    parsedPriority = [];
  }
  try {
    parsedFeatures = JSON.parse(row.featurePreferencesJson);
  } catch {
    parsedFeatures = {};
  }

  return {
    defaultProvider: isValidProviderId(row.defaultProvider) ? row.defaultProvider : null,
    providerPriority: normalizePriority(parsedPriority),
    featurePreferences: normalizeFeaturePreferences(parsedFeatures),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function saveProviderPreferences(
  userId: number,
  input: {
    defaultProvider?: ProviderId | null;
    providerPriority?: ProviderId[];
    featurePreferences?: Partial<Record<ProviderCapabilityId, ProviderId | null>>;
  },
): Promise<ProviderPreferencesData> {
  const current = await getProviderPreferences(userId);
  const now = new Date();

  const nextDefault =
    input.defaultProvider === undefined
      ? current.defaultProvider
      : input.defaultProvider && isValidProviderId(input.defaultProvider)
        ? input.defaultProvider
        : null;

  const nextPriority =
    input.providerPriority !== undefined
      ? normalizePriority(input.providerPriority)
      : current.providerPriority;

  const mergedFeatures: Partial<Record<ProviderCapabilityId, ProviderId>> = {
    ...current.featurePreferences,
  };
  if (input.featurePreferences && typeof input.featurePreferences === 'object') {
    for (const [cap, prov] of Object.entries(input.featurePreferences)) {
      if (!VALID_CAPABILITIES.has(cap as ProviderCapabilityId)) continue;
      if (prov === null || prov === undefined || (prov as string) === '') {
        delete mergedFeatures[cap as ProviderCapabilityId];
      } else if (isValidProviderId(prov)) {
        mergedFeatures[cap as ProviderCapabilityId] = prov;
      }
    }
  }

  await db
    .insert(userProviderPreferences)
    .values({
      userId,
      defaultProvider: nextDefault,
      providerPriorityJson: JSON.stringify(nextPriority),
      featurePreferencesJson: JSON.stringify(mergedFeatures),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [userProviderPreferences.userId],
      set: {
        defaultProvider: nextDefault,
        providerPriorityJson: JSON.stringify(nextPriority),
        featurePreferencesJson: JSON.stringify(mergedFeatures),
        updatedAt: now,
      },
    });

  return {
    defaultProvider: nextDefault,
    providerPriority: nextPriority,
    featurePreferences: mergedFeatures,
    updatedAt: now.toISOString(),
  };
}
