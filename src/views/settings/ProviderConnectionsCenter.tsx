import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { CAPABILITY_LABELS, CLIENT_PROVIDERS } from '../../lib/byok';
import type {
  ProviderCapabilityId,
  ProviderConnectionSummary,
  ProviderId,
  ProviderPreferences,
} from '../../types/studio';

const PROVIDER_ORDER: Array<{
  id: ProviderId;
  mark: string;
  keyDocsLabel: string;
}> = [
  { id: 'gemini', mark: 'G', keyDocsLabel: 'Get a Google Gemini key' },
  { id: 'openai', mark: 'AI', keyDocsLabel: 'Get an OpenAI key' },
  { id: 'elevenlabs', mark: '11', keyDocsLabel: 'Get an ElevenLabs key' },
];

const ROUTABLE_CAPABILITIES: ProviderCapabilityId[] = [
  'tts',
  'dialogue',
  'voice_design',
  'sfx',
  'transcription',
  'translation',
  'creative_script',
  'script_prepare',
];

const MATRIX_CAPABILITIES: ProviderCapabilityId[] = [
  'tts',
  'dialogue',
  'voice_design',
  'sfx',
  'transcription',
  'translation',
  'creative_script',
  'script_prepare',
  'speech_to_speech',
  'voice_cloning',
  'music',
];

interface StorageStatus {
  configured: boolean;
  mode: 'kms' | 'env' | 'unconfigured';
  activeKeyVersion: string;
  code: string | null;
}

export function ProviderConnectionsCenter({
  isAuthenticated,
  onToast,
  onSignIn,
  onConnectionsUpdated,
}: {
  isAuthenticated: boolean;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onSignIn: () => void;
  onConnectionsUpdated?: () => void;
}) {
  const [connections, setConnections] = useState<ProviderConnectionSummary[]>([]);
  const [preferences, setPreferences] = useState<ProviderPreferences>({
    defaultProvider: null,
    providerPriority: ['gemini', 'openai', 'elevenlabs'],
    featurePreferences: {},
    updatedAt: null,
  });
  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [active, setActive] = useState<ProviderId | null>(null);
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const res = await authFetch('/api/settings/provider-connections');
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setConnections(body.connections ?? []);
      if (body.preferences) {
        setPreferences(body.preferences);
      }
      if (body.storage) {
        setStorage(body.storage);
      }
    } catch (e) {
      onToast('error', e instanceof Error ? e.message : 'Unable to load connections.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const connect = async () => {
    if (!active || !key.trim()) {
      onToast('error', 'Enter an API key to continue.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch('/api/settings/provider-connections', {
        method: 'POST',
        body: JSON.stringify({ provider: active, apiKey: key.trim() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setKey('');
      setActive(null);
      onToast('success', `${CLIENT_PROVIDERS[active].name} connected and verified.`);
      await load();
      onConnectionsUpdated?.();
    } catch (e) {
      onToast('error', e instanceof Error ? e.message : 'Connection could not be verified.');
    } finally {
      setBusy(false);
    }
  };

  const test = async (provider: ProviderId) => {
    setBusy(true);
    try {
      const res = await authFetch('/api/settings/provider-connections/test', {
        method: 'POST',
        body: JSON.stringify({ provider }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      onToast('success', body.message);
      await load();
      onConnectionsUpdated?.();
    } catch (e) {
      onToast('error', e instanceof Error ? e.message : 'Connection test failed.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (provider: ProviderId) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/settings/provider-connections/${provider}`, {
        method: 'DELETE',
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      onToast('success', `${CLIENT_PROVIDERS[provider].name} connection removed.`);
      await load();
      onConnectionsUpdated?.();
    } catch (e) {
      onToast('error', e instanceof Error ? e.message : 'Could not remove connection.');
    } finally {
      setBusy(false);
    }
  };

  const persistPreferences = async (next: ProviderPreferences) => {
    setPreferences(next);
    setSavingPrefs(true);
    try {
      const res = await authFetch('/api/settings/provider-preferences', {
        method: 'PUT',
        body: JSON.stringify({
          defaultProvider: next.defaultProvider,
          providerPriority: next.providerPriority,
          featurePreferences: next.featurePreferences,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to save routing preferences.');
      if (body.preferences) {
        setPreferences(body.preferences);
      }
      onToast('success', 'BYOK routing preferences updated.');
      onConnectionsUpdated?.();
    } catch (e) {
      onToast('error', e instanceof Error ? e.message : 'Could not update routing preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const movePriority = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= preferences.providerPriority.length) return;
    const copy = [...preferences.providerPriority];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    void persistPreferences({ ...preferences, providerPriority: copy });
  };

  if (!isAuthenticated) {
    return (
      <section className="rounded-2xl border border-[#ECECF1] bg-white p-8 text-center">
        <KeyRound className="mx-auto mb-3 text-[#8075C3]" />
        <h2 className="text-xl font-semibold text-[#252432]">Your AI Connections</h2>
        <p className="my-2 text-sm text-[#777783]">
          Sign in to securely encrypt and manage your own OpenAI, Google Gemini, and ElevenLabs API keys.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-2 rounded-xl bg-[#8075C3] px-5 py-2.5 text-sm font-medium text-white"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  const healthyCount = connections.filter((c) => c.connectionStatus === 'connected').length;
  const attentionCount = connections.filter((c) => c.connectionStatus === 'attention').length;
  const latestValidation = connections.reduce<string | null>(
    (latest, c) => (c.lastValidatedAt && (!latest || c.lastValidatedAt > latest) ? c.lastValidatedAt : latest),
    null,
  );

  return (
    <section className="space-y-6">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[.08em] text-[#8075C3]">
          Strict Bring Your Own Key (BYOK)
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#252432]">
          AI Connections &amp; Routing
        </h1>
        <p className="mt-1 text-sm text-[#777783]">
          Connect your own AI provider keys. AUDIOVERSE AI never uses hidden platform keys or charges studio credits.
        </p>
      </div>

      {/* Storage Encryption Readiness Alert */}
      {storage && !storage.configured && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F2D0D5] bg-[#FFF5F6] p-4 text-xs text-[#B83242]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Credential Storage Requires Server Configuration ({storage.code})</p>
            <p className="mt-1 text-[#7B2834]">
              Configure a 32+ character <code>ENCRYPTION_MASTER_KEY</code> environment variable (or Cloud KMS variables) on the server before saving keys.
            </p>
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#ECECF1] bg-white p-4">
          <p className="text-xs text-[#777783]">Connected providers</p>
          <p className="font-mono-tabular mt-1 text-2xl font-semibold text-[#252432]">
            {healthyCount} / 3
          </p>
          {attentionCount > 0 && (
            <p className="mt-1 text-[11px] text-amber-700">
              {attentionCount} connection needs re-validation
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#ECECF1] bg-white p-4">
          <p className="text-xs text-[#777783]">Execution model</p>
          <p className="mt-1.5 text-sm font-semibold text-[#252432]">
            100% Customer BYOK
          </p>
          <p className="mt-1 text-[11px] text-[#777783]">
            Active default:{' '}
            {preferences.defaultProvider
              ? CLIENT_PROVIDERS[preferences.defaultProvider].name
              : `Priority order (${preferences.providerPriority.map((id) => CLIENT_PROVIDERS[id].shortName).join(' -> ')})`}
          </p>
        </div>

        <div className="rounded-xl border border-[#ECECF1] bg-white p-4">
          <p className="text-xs text-[#777783]">Credential vault &amp; last check</p>
          <p className="mt-1.5 text-sm font-medium text-[#252432]">
            {latestValidation ? new Date(latestValidation).toLocaleString() : 'No validations yet'}
          </p>
          {storage?.configured && (
            <p className="font-mono-tabular mt-1 text-[11px] text-[#777783]">
              {storage.mode === 'kms' ? 'Cloud KMS Envelope v2' : `HKDF Envelope v3 (${storage.activeKeyVersion})`}
            </p>
          )}
        </div>
      </div>

      {/* Provider Connection Cards */}
      {loading ? (
        <div className="flex justify-center p-10 text-[#8075C3]">
          <Loader2 className="animate-spin" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {PROVIDER_ORDER.map((meta) => {
            const def = CLIENT_PROVIDERS[meta.id];
            const conn = connections.find((c) => c.provider === meta.id);
            const attention = conn?.connectionStatus === 'attention';

            return (
              <article
                key={meta.id}
                className="flex flex-col rounded-2xl border border-[#ECECF1] bg-white p-5 luxury-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#F0EDFA] text-sm font-bold text-[#8075C3]">
                      {meta.mark}
                    </span>
                    <div>
                      <h2 className="font-semibold text-[#252432]">{def.name}</h2>
                      <span
                        className={`text-xs font-medium ${
                          attention
                            ? 'text-amber-700'
                            : conn
                              ? 'text-emerald-700'
                              : 'text-[#888894]'
                        }`}
                      >
                        {attention ? 'Needs attention' : conn ? 'Connected' : 'Not connected'}
                      </span>
                    </div>
                  </div>
                  {conn && (
                    <ShieldCheck
                      className={attention ? 'text-amber-600' : 'text-emerald-600'}
                      size={19}
                    />
                  )}
                </div>

                <p className="my-3.5 min-h-10 text-xs leading-relaxed text-[#777783]">
                  {def.description}
                </p>

                <a
                  className="mb-3.5 inline-flex w-fit items-center gap-1 text-xs font-medium text-[#8075C3] hover:underline"
                  href={def.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {meta.keyDocsLabel}
                  <ExternalLink size={12} />
                </a>

                {conn && (
                  <div className="mb-4 space-y-1 rounded-lg border border-[#ECECF1] bg-[#FAFAFC] px-3 py-2 text-[11px] text-[#777783]">
                    <div>
                      Key: <span className="font-mono text-[#252432]">{conn.maskedKey}</span>
                    </div>
                    {conn.lastUsedAt && (
                      <div>Last used: {new Date(conn.lastUsedAt).toLocaleString()}</div>
                    )}
                  </div>
                )}

                <div className="mt-auto flex flex-wrap gap-2">
                  {conn ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void test(meta.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECF1] bg-white px-3 py-2 text-xs font-medium text-[#4C4A59] hover:border-[#8075C3] disabled:opacity-50"
                      >
                        <RefreshCw size={13} />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActive(meta.id);
                          setKey('');
                        }}
                        className="rounded-lg bg-[#8075C3] px-3 py-2 text-xs font-medium text-white hover:bg-[#6E63B3]"
                      >
                        Replace key
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void remove(meta.id)}
                        aria-label={`Remove ${def.name}`}
                        className="rounded-lg border border-[#ECECF1] p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActive(meta.id);
                        setKey('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#8075C3] px-3 py-2 text-xs font-medium text-white hover:bg-[#6E63B3]"
                    >
                      <Plus size={14} />
                      Connect API key
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Deterministic Routing Preferences */}
      <div className="rounded-2xl border border-[#ECECF1] bg-white p-5 space-y-5 luxury-shadow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#8075C3]" />
            <div>
              <h2 className="text-sm font-semibold text-[#252432]">
                Deterministic Routing &amp; Feature Preferences
              </h2>
              <p className="text-xs text-[#777783]">
                Priority: Explicit selection &rarr; Feature preference &rarr; Default provider &rarr; Compatible fallback order
              </p>
            </div>
          </div>
          {savingPrefs && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#8075C3]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </span>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-[#ECECF1] bg-[#FAFAFC] p-4">
            <div>
              <label
                htmlFor="default-provider-select"
                className="block text-xs font-semibold text-[#252432]"
              >
                Global Default Provider
              </label>
              <p className="text-[11px] text-[#777783]">
                Used automatically when compatible and no per-feature override is set.
              </p>
              <select
                id="default-provider-select"
                value={preferences.defaultProvider ?? ''}
                onChange={(e) =>
                  void persistPreferences({
                    ...preferences,
                    defaultProvider: (e.target.value || null) as ProviderId | null,
                  })
                }
                className="mt-2 w-full rounded-lg border border-[#E4E4EA] bg-white px-3 py-2 text-xs font-medium text-[#252432] focus:border-[#8075C3] focus:outline-none"
              >
                <option value="">Use Priority Order Below (Automatic)</option>
                {PROVIDER_ORDER.map(({ id }) => (
                  <option key={id} value={id}>
                    {CLIENT_PROVIDERS[id].name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <p className="text-xs font-semibold text-[#252432]">Compatible Provider Priority Order</p>
              <p className="mb-2 text-[11px] text-[#777783]">
                Used when selecting a compatible connected key automatically (never switches mid-failure).
              </p>
              <div className="space-y-1.5">
                {preferences.providerPriority.map((pid, idx) => (
                  <div
                    key={pid}
                    className="flex items-center justify-between rounded-lg border border-[#ECECF1] bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[11px] text-[#777783]">
                        #{idx + 1}
                      </span>
                      <span className="font-medium text-[#252432]">
                        {CLIENT_PROVIDERS[pid].name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || savingPrefs}
                        onClick={() => movePriority(idx, -1)}
                        aria-label={`Move ${CLIENT_PROVIDERS[pid].name} up`}
                        className="rounded border border-[#ECECF1] p-1 text-[#777783] hover:text-[#252432] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === preferences.providerPriority.length - 1 || savingPrefs}
                        onClick={() => movePriority(idx, 1)}
                        aria-label={`Move ${CLIENT_PROVIDERS[pid].name} down`}
                        className="rounded border border-[#ECECF1] p-1 text-[#777783] hover:text-[#252432] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#ECECF1] bg-[#FAFAFC] p-4">
            <p className="text-xs font-semibold text-[#252432]">Per-Feature Routing Overrides</p>
            <p className="mb-3 text-[11px] text-[#777783]">
              Pin a specific compatible provider for any audio or script studio.
            </p>
            <div className="space-y-2">
              {ROUTABLE_CAPABILITIES.map((cap) => {
                const compatible = PROVIDER_ORDER.map((p) => p.id).filter(
                  (id) => CLIENT_PROVIDERS[id].capabilities[cap]?.status === 'supported',
                );
                return (
                  <div
                    key={cap}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#ECECF1] bg-white px-3 py-2"
                  >
                    <span className="text-xs font-medium text-[#252432]">
                      {CAPABILITY_LABELS[cap]}
                    </span>
                    <select
                      aria-label={`Preferred provider for ${CAPABILITY_LABELS[cap]}`}
                      value={preferences.featurePreferences[cap] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value as ProviderId | '';
                        const nextFeatures = { ...preferences.featurePreferences };
                        if (!val) delete nextFeatures[cap];
                        else nextFeatures[cap] = val;
                        void persistPreferences({
                          ...preferences,
                          featurePreferences: nextFeatures,
                        });
                      }}
                      className="rounded-md border border-[#E4E4EA] bg-[#FAFAFC] px-2.5 py-1 text-xs text-[#252432] focus:border-[#8075C3] focus:outline-none"
                    >
                      <option value="">Default / Priority</option>
                      {compatible.map((id) => (
                        <option key={id} value={id}>
                          {CLIENT_PROVIDERS[id].name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Verified Provider Capability Matrix */}
      <div className="rounded-2xl border border-[#ECECF1] bg-white p-5 luxury-shadow">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-[#252432]">Verified Provider Capability Matrix</h2>
          <p className="text-xs text-[#777783]">
            Transparent feature compatibility checked by the routing engine before every API call.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-wider text-[#777783]">
                <th className="py-2 pr-4 font-medium">Studio Capability</th>
                <th className="py-2 pr-4 font-medium">Google Gemini</th>
                <th className="py-2 pr-4 font-medium">OpenAI</th>
                <th className="py-2 font-medium">ElevenLabs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2F7]">
              {MATRIX_CAPABILITIES.map((cap) => (
                <tr key={cap}>
                  <td className="py-2.5 pr-4 font-medium text-[#252432]">
                    {CAPABILITY_LABELS[cap]}
                  </td>
                  {(['gemini', 'openai', 'elevenlabs'] as ProviderId[]).map((pid) => {
                    const entry = CLIENT_PROVIDERS[pid].capabilities[cap];
                    const supported = entry.status === 'supported';
                    return (
                      <td key={pid} className="py-2.5 pr-4">
                        {supported ? (
                          <div className="flex flex-col">
                            <span className="inline-flex w-fit items-center gap-1 rounded border border-[#D4EFE2] bg-[#F2FBF6] px-2 py-0.5 text-[10px] font-medium text-[#1E7A4E]">
                              <CheckCircle2 className="h-3 w-3" />
                              Supported
                            </span>
                            <span className="font-mono-tabular mt-0.5 text-[10px] text-[#777783]">
                              {entry.defaultModel}
                            </span>
                          </div>
                        ) : (
                          <span
                            title={entry.note}
                            className="inline-flex w-fit items-center gap-1 rounded border border-[#ECECF1] bg-[#FAFAFC] px-2 py-0.5 text-[10px] text-[#888894]"
                          >
                            Unsupported
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-[#ECECF1] bg-[#FAFAFC] p-4 text-xs leading-relaxed text-[#777783]">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#8075C3]" />
        Keys are encrypted per user and provider using HKDF-SHA256 + AES-256-GCM (or Cloud KMS envelope encryption) before persistence. Plaintext keys are never logged or returned to browsers.
      </div>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-title"
          className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="connect-title" className="text-lg font-semibold text-[#252432]">
                Connect {CLIENT_PROVIDERS[active].name}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActive(null);
                  setKey('');
                }}
                aria-label="Close"
                className="rounded-lg p-2 text-[#777783]"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#777783]">
              Paste your {CLIENT_PROVIDERS[active].name} API key ({CLIENT_PROVIDERS[active].keyHint}). It will be tested before encrypted storage.
            </p>
            <label htmlFor="provider-key" className="mt-5 block text-xs font-medium text-[#4C4A59]">
              API key
            </label>
            <div className="mt-2 flex rounded-xl border border-[#DCD9E7] focus-within:border-[#8075C3]">
              <input
                id="provider-key"
                autoComplete="off"
                type={visible ? 'text' : 'password'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="min-w-0 flex-1 rounded-l-xl px-3 py-3 text-sm outline-none"
                placeholder="Paste your API key"
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? 'Hide key' : 'Show key'}
                className="px-3 text-[#777783]"
              >
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setActive(null);
                  setKey('');
                }}
                className="rounded-xl border border-[#ECECF1] px-4 py-2.5 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !key.trim()}
                onClick={() => void connect()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#8075C3] px-4 py-2.5 text-sm text-white disabled:opacity-50"
              >
                {busy && <Loader2 className="animate-spin" size={15} />}
                Test &amp; Connect
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
