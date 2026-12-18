import { AlertTriangle, CheckCircle2, KeyRound, SlidersHorizontal } from 'lucide-react';
import {
  CLIENT_PROVIDERS,
  getCompatibleProviders,
  resolveClientAutoProvider,
} from '../lib/byok';
import type {
  ProviderCapabilityId,
  ProviderConnectionSummary,
  ProviderId,
  ProviderPreferences,
} from '../types/studio';

interface ProviderSelectorBarProps {
  capability: ProviderCapabilityId;
  selectedProvider: ProviderId | '';
  selectedModel?: string;
  onChangeProvider: (provider: ProviderId | '') => void;
  onChangeModel?: (model: string) => void;
  connections: ProviderConnectionSummary[];
  preferences?: ProviderPreferences;
  isAuthenticated: boolean;
  onOpenConnections: () => void;
  onSignIn: () => void;
}

export function ProviderSelectorBar({
  capability,
  selectedProvider,
  selectedModel,
  onChangeProvider,
  onChangeModel,
  connections,
  preferences,
  isAuthenticated,
  onOpenConnections,
  onSignIn,
}: ProviderSelectorBarProps) {
  const compatible = getCompatibleProviders(capability);
  const autoResolved = resolveClientAutoProvider(capability, connections, preferences);
  const connMap = new Map(connections.map((c) => [c.provider, c]));

  const effectiveProvider: ProviderId | null = selectedProvider
    ? selectedProvider
    : autoResolved.provider;
  const effectiveConn = effectiveProvider ? connMap.get(effectiveProvider) : undefined;
  const isReady =
    isAuthenticated &&
    effectiveProvider !== null &&
    compatible.includes(effectiveProvider) &&
    effectiveConn?.connectionStatus === 'connected';
  const needsAttention =
    isAuthenticated &&
    effectiveProvider !== null &&
    effectiveConn?.connectionStatus === 'attention';

  const models = effectiveProvider
    ? CLIENT_PROVIDERS[effectiveProvider].capabilities[capability]?.models ?? []
    : [];
  const activeModel =
    selectedModel && models.some((m) => m.id === selectedModel)
      ? selectedModel
      : effectiveProvider
        ? CLIENT_PROVIDERS[effectiveProvider].capabilities[capability]?.defaultModel ?? ''
        : '';

  return (
    <div className="rounded-xl border border-[#ECECF1] bg-[#FAFAFC] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E2F1] bg-white text-[#8075C3]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-[#25242F]">BYOK Provider Routing</span>
              {!isAuthenticated ? (
                <span className="rounded border border-[#E4E4EA] bg-white px-2 py-0.5 text-[10px] font-medium text-[#777783]">
                  Sign in required
                </span>
              ) : isReady ? (
                <span className="inline-flex items-center gap-1 rounded border border-[#D4EFE2] bg-[#F2FBF6] px-2 py-0.5 text-[10px] font-medium text-[#1E7A4E]">
                  <CheckCircle2 className="h-3 w-3" />
                  {CLIENT_PROVIDERS[effectiveProvider!].shortName} ready
                </span>
              ) : needsAttention ? (
                <span className="inline-flex items-center gap-1 rounded border border-[#F5DFA6] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-medium text-[#9A6300]">
                  <AlertTriangle className="h-3 w-3" />
                  Key needs attention
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded border border-[#F2D0D5] bg-[#FFF5F6] px-2 py-0.5 text-[10px] font-medium text-[#B83242]">
                  <KeyRound className="h-3 w-3" />
                  API key required
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#777783]">
              Compatible:{' '}
              {compatible.map((id) => CLIENT_PROVIDERS[id].shortName).join(' · ') || 'None'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select AI Provider"
            value={selectedProvider}
            onChange={(e) => {
              const val = e.target.value as ProviderId | '';
              onChangeProvider(val);
              if (onChangeModel) {
                const targetProv = val || autoResolved.provider;
                const nextDefault = targetProv
                  ? CLIENT_PROVIDERS[targetProv].capabilities[capability]?.defaultModel ?? ''
                  : '';
                onChangeModel(nextDefault);
              }
            }}
            className="rounded-lg border border-[#E4E4EA] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#25242F] focus:border-[#8075C3] focus:outline-none"
          >
            <option value="">
              Auto ({autoResolved.provider ? CLIENT_PROVIDERS[autoResolved.provider].shortName : 'None connected'})
            </option>
            {compatible.map((id) => {
              const c = connMap.get(id);
              const tag = !c
                ? 'Not connected'
                : c.connectionStatus === 'attention'
                  ? 'Needs attention'
                  : 'Connected';
              return (
                <option key={id} value={id}>
                  {CLIENT_PROVIDERS[id].name} ({tag})
                </option>
              );
            })}
          </select>

          {onChangeModel && models.length > 0 && (
            <select
              aria-label="Select Model"
              value={activeModel}
              onChange={(e) => onChangeModel(e.target.value)}
              className="rounded-lg border border-[#E4E4EA] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#25242F] focus:border-[#8075C3] focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          )}

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg bg-[#8075C3] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#6E63B3]"
            >
              Sign in to Connect Key
            </button>
          ) : !isReady ? (
            <button
              type="button"
              onClick={onOpenConnections}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8075C3] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#6E63B3]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {needsAttention ? 'Fix Key' : 'Connect API Key'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenConnections}
              className="rounded-lg border border-[#E4E4EA] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#25242F] transition hover:border-[#8075C3] hover:text-[#8075C3]"
            >
              Connections
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
