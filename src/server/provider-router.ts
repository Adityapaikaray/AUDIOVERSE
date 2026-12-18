import {
  ALL_PROVIDER_IDS,
  getCompatibleProvidersForCapability,
  isProviderCapabilitySupported,
  isValidProviderId,
  PROVIDER_REGISTRY,
  resolveModelForProvider,
  type ProviderCapabilityId,
  type ProviderId,
} from './provider-registry.ts';
import {
  getProviderKeyRecord,
  listProviderConnections,
  type ProviderConnectionRecord,
} from '../db/provider-connections.ts';
import { getDecryptedApiKeyForUser } from '../db/ai-connections.ts';
import { getProviderPreferences, type ProviderPreferencesData } from '../db/provider-preferences.ts';

export type ProviderRoutingErrorCode =
  | 'INVALID_PROVIDER'
  | 'CAPABILITY_UNSUPPORTED'
  | 'CONNECTION_REQUIRED'
  | 'CONNECTION_NEEDS_ATTENTION';

export class ProviderRoutingError extends Error {
  constructor(
    readonly status: number,
    readonly code: ProviderRoutingErrorCode,
    message: string,
    readonly details?: {
      provider?: ProviderId;
      capability?: ProviderCapabilityId;
      compatibleProviders?: ProviderId[];
    },
  ) {
    super(message);
    this.name = 'ProviderRoutingError';
  }
}

export interface ResolvedProviderRoute {
  provider: ProviderId;
  model: string;
  apiKey: string;
  source: 'explicit' | 'feature_preference' | 'default_provider' | 'priority_order' | 'legacy_gemini';
}

export interface RoutingDependencies {
  loadConnections: (userId: number) => Promise<ProviderConnectionRecord[]>;
  loadPreferences: (userId: number) => Promise<ProviderPreferencesData>;
  loadKeyRecord: (
    userId: number,
    provider: ProviderId,
  ) => Promise<{ apiKey: string; connectionStatus: 'connected' | 'attention' } | null>;
  loadLegacyGeminiKey: (userId: number) => Promise<string | null>;
}

const defaultDeps: RoutingDependencies = {
  loadConnections: listProviderConnections,
  loadPreferences: getProviderPreferences,
  loadKeyRecord: getProviderKeyRecord,
  loadLegacyGeminiKey: getDecryptedApiKeyForUser,
};

async function tryLoadValidKey(
  userId: number,
  provider: ProviderId,
  deps: RoutingDependencies,
): Promise<{ apiKey: string; source: 'primary' | 'legacy_gemini' } | null> {
  const rec = await deps.loadKeyRecord(userId, provider);
  if (rec) {
    if (rec.connectionStatus === 'attention') {
      return null;
    }
    return { apiKey: rec.apiKey, source: 'primary' };
  }
  if (provider === 'gemini') {
    const legacy = await deps.loadLegacyGeminiKey(userId);
    if (legacy) {
      return { apiKey: legacy, source: 'legacy_gemini' };
    }
  }
  return null;
}

export async function resolveByokProviderRoute(
  params: {
    userId: number;
    capability: ProviderCapabilityId;
    requestedProvider?: string | null;
    requestedModel?: string | null;
  },
  deps: RoutingDependencies = defaultDeps,
): Promise<ResolvedProviderRoute> {
  const { userId, capability, requestedProvider, requestedModel } = params;
  const compatible = getCompatibleProvidersForCapability(capability);

  // 1. Explicit provider specified on the operation — strictly validate and NEVER silently switch.
  if (requestedProvider !== undefined && requestedProvider !== null && requestedProvider !== '') {
    if (!isValidProviderId(requestedProvider)) {
      throw new ProviderRoutingError(
        400,
        'INVALID_PROVIDER',
        `Unsupported provider "${requestedProvider}". Choose from Gemini, OpenAI, or ElevenLabs.`,
        { capability, compatibleProviders: compatible },
      );
    }

    if (!isProviderCapabilitySupported(requestedProvider, capability)) {
      const capNote = PROVIDER_REGISTRY[requestedProvider].capabilities[capability]?.note;
      throw new ProviderRoutingError(
        400,
        'CAPABILITY_UNSUPPORTED',
        `${PROVIDER_REGISTRY[requestedProvider].name} does not support ${capability} in AUDIOVERSE.${capNote ? ` ${capNote}` : ''}`,
        { provider: requestedProvider, capability, compatibleProviders: compatible },
      );
    }

    const rec = await deps.loadKeyRecord(userId, requestedProvider);
    if (rec?.connectionStatus === 'attention') {
      throw new ProviderRoutingError(
        403,
        'CONNECTION_NEEDS_ATTENTION',
        `Your ${PROVIDER_REGISTRY[requestedProvider].name} API key requires re-validation in AI Connections before continuing.`,
        { provider: requestedProvider, capability, compatibleProviders: compatible },
      );
    }

    const loaded = await tryLoadValidKey(userId, requestedProvider, deps);
    if (!loaded) {
      throw new ProviderRoutingError(
        403,
        'CONNECTION_REQUIRED',
        `${PROVIDER_REGISTRY[requestedProvider].name} API key is not connected. Connect it in Settings -> AI Connections.`,
        { provider: requestedProvider, capability, compatibleProviders: compatible },
      );
    }

    return {
      provider: requestedProvider,
      model: resolveModelForProvider(requestedProvider, capability, requestedModel || undefined),
      apiKey: loaded.apiKey,
      source: loaded.source === 'legacy_gemini' ? 'legacy_gemini' : 'explicit',
    };
  }

  // Load saved connections and preferences for deterministic automatic selection
  const [connections, prefs] = await Promise.all([
    deps.loadConnections(userId),
    deps.loadPreferences(userId),
  ]);

  const statusByProvider = new Map<ProviderId, 'connected' | 'attention'>();
  for (const conn of connections) {
    statusByProvider.set(conn.provider, conn.connectionStatus);
  }

  const candidateOrder: Array<{
    provider: ProviderId;
    source: ResolvedProviderRoute['source'];
  }> = [];

  const featurePref = prefs.featurePreferences[capability];
  if (featurePref && isProviderCapabilitySupported(featurePref, capability)) {
    candidateOrder.push({ provider: featurePref, source: 'feature_preference' });
  }

  if (
    prefs.defaultProvider &&
    isProviderCapabilitySupported(prefs.defaultProvider, capability) &&
    !candidateOrder.some((c) => c.provider === prefs.defaultProvider)
  ) {
    candidateOrder.push({ provider: prefs.defaultProvider, source: 'default_provider' });
  }

  const priorityList = prefs.providerPriority.length > 0 ? prefs.providerPriority : ALL_PROVIDER_IDS;
  for (const p of priorityList) {
    if (
      isProviderCapabilitySupported(p, capability) &&
      !candidateOrder.some((c) => c.provider === p)
    ) {
      candidateOrder.push({ provider: p, source: 'priority_order' });
    }
  }

  const attentionCompatible: ProviderId[] = [];

  for (const candidate of candidateOrder) {
    const connStatus = statusByProvider.get(candidate.provider);
    if (connStatus === 'attention') {
      attentionCompatible.push(candidate.provider);
      continue;
    }

    const loaded = await tryLoadValidKey(userId, candidate.provider, deps);
    if (loaded) {
      return {
        provider: candidate.provider,
        model: resolveModelForProvider(candidate.provider, capability, requestedModel || undefined),
        apiKey: loaded.apiKey,
        source: loaded.source === 'legacy_gemini' ? 'legacy_gemini' : candidate.source,
      };
    }
  }

  if (attentionCompatible.length > 0) {
    const first = attentionCompatible[0];
    throw new ProviderRoutingError(
      403,
      'CONNECTION_NEEDS_ATTENTION',
      `Your ${PROVIDER_REGISTRY[first].name} API key needs attention. Re-test or replace your key in AI Connections.`,
      { provider: first, capability, compatibleProviders: compatible },
    );
  }

  const friendlyList = compatible.map((p) => PROVIDER_REGISTRY[p].name).join(' or ');
  throw new ProviderRoutingError(
    403,
    'CONNECTION_REQUIRED',
    `Connect your own ${friendlyList} API key in Settings -> AI Connections to use this feature.`,
    { capability, compatibleProviders: compatible },
  );
}
