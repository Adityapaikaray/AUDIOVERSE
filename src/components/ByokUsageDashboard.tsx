import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertCircle, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import { CAPABILITY_LABELS, CLIENT_PROVIDERS } from '../lib/byok';
import { authFetch } from '../lib/firebase';
import { formatIndianNumber } from '../lib/i18n';
import type {
  ByokUsagePayload,
  ByokUsageTimeframe,
  ProviderCapabilityId,
  ProviderId,
} from '../types/studio';

interface ByokUsageDashboardProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onOpenConnections?: () => void;
  compact?: boolean;
}

const TIMEFRAMES: Array<{ id: ByokUsageTimeframe; label: string }> = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: '12m', label: '12M' },
];

export function ByokUsageDashboard({
  isAuthenticated,
  onSignIn,
  onOpenConnections,
  compact = false,
}: ByokUsageDashboardProps) {
  const [timeframe, setTimeframe] = useState<ByokUsageTimeframe>('30d');
  const [providerFilter, setProviderFilter] = useState<ProviderId | 'all'>('all');
  const [capabilityFilter, setCapabilityFilter] = useState<ProviderCapabilityId | 'all'>('all');
  const [data, setData] = useState<ByokUsagePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUsage = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        timeframe,
        provider: providerFilter,
        capability: capabilityFilter,
      });
      const res = await authFetch(`/api/usage/byok?${qs.toString()}`);
      const json = (await res.json()) as ByokUsagePayload & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load BYOK telemetry.');
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load usage telemetry.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, timeframe, providerFilter, capabilityFilter]);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  if (!isAuthenticated) {
    return (
      <div className="rounded-xl border border-[#ECECF1] bg-white p-6 text-center luxury-shadow">
        <KeyRound className="mx-auto mb-2.5 h-6 w-6 text-[#8075C3]" />
        <h3 className="text-base font-semibold text-[#25242F]">Sign in to view BYOK API Telemetry</h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-[#777783]">
          Inspect live provider request counts, characters synthesized, audio durations, and token metadata reported directly from your own API keys.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-4 rounded-lg bg-[#8075C3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#6E63B3]"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ECECF1] bg-white p-4 luxury-shadow">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E4E4EA] bg-[#FAFAFC] p-0.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  timeframe === tf.id
                    ? 'bg-[#8075C3] text-white'
                    : 'text-[#777783] hover:text-[#25242F]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by AI Provider"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value as ProviderId | 'all')}
            className="rounded-lg border border-[#E4E4EA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#25242F] focus:border-[#8075C3] focus:outline-none"
          >
            <option value="all">All Providers</option>
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="elevenlabs">ElevenLabs</option>
          </select>

          <select
            aria-label="Filter by Feature"
            value={capabilityFilter}
            onChange={(e) => setCapabilityFilter(e.target.value as ProviderCapabilityId | 'all')}
            className="rounded-lg border border-[#E4E4EA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#25242F] focus:border-[#8075C3] focus:outline-none"
          >
            <option value="all">All Features</option>
            <option value="tts">Text to Speech</option>
            <option value="dialogue">Multi-Speaker Dialogue</option>
            <option value="voice_design">Voice Design</option>
            <option value="sfx">Sound Effects (SFX)</option>
            <option value="transcription">Audio Transcription</option>
            <option value="translation">Translation & Dubbing</option>
            <option value="creative_script">Creative Scriptwriter</option>
            <option value="script_prepare">Script Assistant</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {onOpenConnections && (
            <button
              type="button"
              onClick={onOpenConnections}
              className="rounded-lg border border-[#E4E4EA] bg-white px-3 py-1.5 text-xs font-medium text-[#25242F] hover:border-[#8075C3] hover:text-[#8075C3]"
            >
              Manage Keys
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadUsage()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4EA] bg-white px-3 py-1.5 text-xs font-medium text-[#25242F] hover:border-[#8075C3] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-[#F2D0D5] bg-[#FFF5F6] px-4 py-3 text-xs text-[#B83242]">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadUsage()}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl border border-[#ECECF1] bg-white p-4" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#ECECF1] bg-white p-4 luxury-shadow">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#777783]">
                API Calls ({timeframe.toUpperCase()})
              </p>
              <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#25242F]">
                {formatIndianNumber(data.totals.totalRequests)}
              </p>
              <p className="mt-1 text-[11px] text-[#777783]">
                {formatIndianNumber(data.totals.successRequests)} succeeded · {formatIndianNumber(data.totals.errorRequests)} failed
              </p>
            </div>

            <div className="rounded-xl border border-[#ECECF1] bg-white p-4 luxury-shadow">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#777783]">
                Delivery Reliability
              </p>
              <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#25242F]">
                {data.totals.totalRequests > 0 ? `${data.totals.successRate}%` : 'Not available'}
              </p>
              <p className="mt-1 text-[11px] text-[#777783]">Direct BYOK upstream status</p>
            </div>

            <div className="rounded-xl border border-[#ECECF1] bg-white p-4 luxury-shadow">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#777783]">
                Characters & Audio
              </p>
              <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#25242F]">
                {formatIndianNumber(data.totals.totalCharacters)}
              </p>
              <p className="mt-1 text-[11px] text-[#777783]">
                <span className="font-mono-tabular">{data.totals.totalDurationSec.toFixed(1)}s</span> audio rendered
              </p>
            </div>

            <div className="rounded-xl border border-[#ECECF1] bg-white p-4 luxury-shadow">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#777783]">
                Provider Tokens Logged
              </p>
              <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#25242F]">
                {data.totals.totalTokens > 0 ? formatIndianNumber(data.totals.totalTokens) : 'Not available'}
              </p>
              <p className="mt-1 text-[11px] text-[#777783]">
                {data.totals.totalTokens > 0
                  ? `${formatIndianNumber(data.totals.totalInputTokens)} in · ${formatIndianNumber(data.totals.totalOutputTokens)} out`
                  : data.totals.totalRequests > 0
                    ? 'Provider token breakdown not available'
                    : 'No API calls recorded in timeframe'}
              </p>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-[#ECECF1] bg-white p-5 luxury-shadow lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#25242F]">Request Activity</h3>
                  <p className="text-[11px] text-[#777783]">
                    Daily requests routed through your personal API keys
                  </p>
                </div>
                <Activity className="h-4 w-4 text-[#8075C3]" />
              </div>

              {data.daily.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-[#E4E4EA] bg-[#FAFAFC] text-xs text-[#777783]">
                  No BYOK API calls logged in the selected filter range yet.
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.daily}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ECECF1" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: '#777783' }}
                        tickFormatter={(v: string) => v.slice(5)}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777783' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #ECECF1',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="successes" name="Success" stackId="req" fill="#8075C3" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="errors" name="Failed" stackId="req" fill="#E38B94" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#ECECF1] bg-white p-5 luxury-shadow">
              <h3 className="text-sm font-semibold text-[#25242F]">Usage by Provider</h3>
              <p className="text-[11px] text-[#777783]">Grouped by authenticated provider route</p>
              <div className="mt-4 space-y-2.5">
                {data.byProvider.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E4E4EA] bg-[#FAFAFC] p-4 text-center text-xs text-[#777783]">
                    No provider telemetry yet.
                  </p>
                ) : (
                  data.byProvider.map((item) => {
                    const pName =
                      CLIENT_PROVIDERS[item.provider as ProviderId]?.name ?? item.provider;
                    return (
                      <div
                        key={item.provider}
                        className="flex items-center justify-between rounded-lg border border-[#ECECF1] bg-[#FAFAFC] px-3 py-2.5"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#25242F]">{pName}</p>
                          <p className="font-mono-tabular text-[11px] text-[#777783]">
                            {formatIndianNumber(item.characters)} chars · {item.durationSec.toFixed(1)}s
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono-tabular text-xs font-semibold text-[#8075C3]">
                            {formatIndianNumber(item.requests)} reqs
                          </p>
                          <p className="font-mono-tabular text-[10px] text-[#777783]">
                            {item.totalTokens > 0
                              ? `${formatIndianNumber(item.totalTokens)} tok`
                              : 'Tokens: Not available'}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {data.byCapability.length > 0 && (
                <>
                  <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-[#777783]">
                    By Studio Feature
                  </h4>
                  <div className="mt-2 space-y-1.5">
                    {data.byCapability.slice(0, 5).map((cap) => (
                      <div key={cap.capability} className="flex items-center justify-between text-xs">
                        <span className="text-[#25242F]">
                          {CAPABILITY_LABELS[cap.capability as ProviderCapabilityId] ?? cap.capability}
                        </span>
                        <span className="font-mono-tabular font-medium text-[#777783]">
                          {formatIndianNumber(cap.requests)} calls
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {!compact && (
            <div className="rounded-xl border border-[#ECECF1] bg-white p-5 luxury-shadow">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#25242F]">Recent API Request Log</h3>
                  <p className="text-[11px] text-[#777783]">
                    Timestamps, provider models, volume & upstream status without exposing credentials
                  </p>
                </div>
              </div>

              {data.recentEvents.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E4E4EA] bg-[#FAFAFC] p-6 text-center text-xs text-[#777783]">
                  Your BYOK API call ledger is empty for this filter. Generate audio in any studio to see telemetry here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-wider text-[#777783]">
                        <th className="py-2 pr-3 font-medium">Time</th>
                        <th className="py-2 pr-3 font-medium">Provider / Model</th>
                        <th className="py-2 pr-3 font-medium">Feature</th>
                        <th className="py-2 pr-3 font-medium">Volume</th>
                        <th className="py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F2F7]">
                      {data.recentEvents.map((ev) => (
                        <tr key={ev.id}>
                          <td className="font-mono-tabular whitespace-nowrap py-2.5 pr-3 text-[#777783]">
                            {new Date(ev.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="font-semibold text-[#25242F]">
                              {CLIENT_PROVIDERS[ev.provider as ProviderId]?.shortName ?? ev.provider}
                            </span>
                            <span className="font-mono-tabular ml-1.5 text-[11px] text-[#777783]">
                              {ev.model || 'Not available'}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-[#25242F]">
                            {CAPABILITY_LABELS[ev.capability as ProviderCapabilityId] ?? ev.capability}
                          </td>
                          <td className="font-mono-tabular py-2.5 pr-3 text-[#777783]">
                            {ev.characterCount === 0 && ev.durationSec === 0 && ev.totalTokens === 0 ? (
                              'Not available'
                            ) : (
                              <>
                                {ev.characterCount > 0 ? `${formatIndianNumber(ev.characterCount)} ch` : ''}
                                {ev.durationSec > 0
                                  ? `${ev.characterCount > 0 ? ' · ' : ''}${ev.durationSec.toFixed(1)}s`
                                  : ''}
                                {ev.totalTokens > 0
                                  ? ` · ${formatIndianNumber(ev.totalTokens)} tok`
                                  : ' · Tokens: Not available'}
                              </>
                            )}
                          </td>
                          <td className="py-2.5">
                            {ev.status === 'success' ? (
                              <span className="inline-flex items-center gap-1 rounded border border-[#D4EFE2] bg-[#F2FBF6] px-2 py-0.5 text-[11px] font-medium text-[#1E7A4E]">
                                <CheckCircle2 className="h-3 w-3" />
                                Success
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded border border-[#F2D0D5] bg-[#FFF5F6] px-2 py-0.5 text-[11px] font-medium text-[#B83242]">
                                <AlertCircle className="h-3 w-3" />
                                {ev.errorCode || 'Failed'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
