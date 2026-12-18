/Users/adityapaikaray/.zprofile:19: no such file or directory: /opt/homebrew/bin/brew
import { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink, Eye, EyeOff, KeyRound, Loader2, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase';

type Provider = 'openai' | 'gemini' | 'elevenlabs';
type Connection = { provider: Provider; maskedKey: string; connectionStatus: string; lastValidatedAt: string | null };
const providers: Array<{ id: Provider; name: string; description: string; url: string; link: string; mark: string }> = [
  { id: 'openai', name: 'OpenAI', description: 'Connect OpenAI for compatible speech and audio tools.', url: 'https://platform.openai.com/api-keys', link: 'Get an OpenAI key', mark: 'AI' },
  { id: 'gemini', name: 'Google Gemini', description: 'Connect a Gemini API key from Google AI Studio.', url: 'https://aistudio.google.com/app/apikey', link: 'Get a Gemini key', mark: 'G' },
  { id: 'elevenlabs', name: 'ElevenLabs', description: 'Connect ElevenLabs for voices and speech tools.', url: 'https://elevenlabs.io/app/settings/api-keys', link: 'Get an ElevenLabs key', mark: '11' },
];

export function ProviderConnectionsCenter({ isAuthenticated, onToast, onSignIn }: {
  isAuthenticated: boolean; onToast: (kind: 'success' | 'error' | 'info', message: string) => void; onSignIn: () => void;
}) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Provider | null>(null);
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!isAuthenticated) { setLoading(false); return; }
    try { const res = await authFetch('/api/settings/provider-connections'); const body = await res.json(); if (!res.ok) throw new Error(body.error); setConnections(body.connections ?? []); }
    catch (e) { onToast('error', e instanceof Error ? e.message : 'Unable to load connections.'); }
    finally { setLoading(false); }
  }, [isAuthenticated, onToast]);
  useEffect(() => { void load(); }, [load]);
  const connect = async () => {
    if (!active || !key.trim()) { onToast('error', 'Enter an API key to continue.'); return; }
    setBusy(true);
    try { const res = await authFetch('/api/settings/provider-connections', { method: 'POST', body: JSON.stringify({ provider: active, apiKey: key.trim() }) }); const body = await res.json(); if (!res.ok) throw new Error(body.error); setKey(''); setActive(null); onToast('success', `${providers.find(p => p.id === active)?.name} connected and verified.`); await load(); }
    catch (e) { onToast('error', e instanceof Error ? e.message : 'Connection could not be verified.'); }
    finally { setBusy(false); }
  };
  const test = async (provider: Provider) => {
    setBusy(true);
    try { const res = await authFetch('/api/settings/provider-connections/test', { method: 'POST', body: JSON.stringify({ provider }) }); const body = await res.json(); if (!res.ok) throw new Error(body.error); onToast('success', body.message); await load(); }
    catch (e) { onToast('error', e instanceof Error ? e.message : 'Connection test failed.'); }
    finally { setBusy(false); }
  };
  const remove = async (provider: Provider) => {
    setBusy(true);
    try { const res = await authFetch(`/api/settings/provider-connections/${provider}`, { method: 'DELETE' }); const body = await res.json(); if (!res.ok) throw new Error(body.error); onToast('success', 'Provider connection removed.'); await load(); }
    catch (e) { onToast('error', e instanceof Error ? e.message : 'Could not remove connection.'); }
    finally { setBusy(false); }
  };
  if (!isAuthenticated) return <section className="rounded-2xl border border-[#ECECF1] bg-white p-8 text-center"><KeyRound className="mx-auto mb-3 text-[#8075C3]"/><h2 className="text-xl font-semibold text-[#252432]">Your AI Connections</h2><p className="my-2 text-sm text-[#777783]">Sign in to connect and manage your provider credentials securely.</p><button onClick={onSignIn} className="mt-2 rounded-xl bg-[#8075C3] px-5 py-2.5 text-sm text-white">Sign in</button></section>;
  return <section className="space-y-6">
    <div><p className="text-[11px] font-medium uppercase tracking-[.08em] text-[#8075C3]">API Connections</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#252432]">Your AI Connections</h1><p className="mt-1 text-sm text-[#777783]">Connect your own AI providers and manage your API credentials securely.</p></div>
    <div className="grid gap-4 sm:grid-cols-3"><div className="rounded-xl border border-[#ECECF1] bg-white p-4"><p className="text-xs text-[#777783]">Connected providers</p><p className="mt-1 text-2xl font-semibold text-[#252432]">{connections.length} / 3</p></div><div className="rounded-xl border border-[#ECECF1] bg-white p-4"><p className="text-xs text-[#777783]">Last successful test</p><p className="mt-2 text-sm font-medium text-[#252432]">{connections.reduce<string | null>((latest, c) => c.lastValidatedAt && (!latest || c.lastValidatedAt > latest) ? c.lastValidatedAt : latest, null) ? new Date(connections.reduce<string | null>((latest, c) => c.lastValidatedAt && (!latest || c.lastValidatedAt > latest) ? c.lastValidatedAt : latest, null)!).toLocaleString() : 'No tests yet'}</p></div><div className="rounded-xl border border-[#ECECF1] bg-white p-4"><p className="text-xs text-[#777783]">Current routing</p><p className="mt-2 text-sm font-medium text-[#252432]">AUDIOVERSE Managed AI</p></div></div>
    {loading ? <div className="flex justify-center p-10 text-[#8075C3]"><Loader2 className="animate-spin"/></div> : <div className="grid gap-4 lg:grid-cols-3">{providers.map(p => { const conn = connections.find(c => c.provider === p.id); const attention = conn?.connectionStatus === 'attention'; return <article key={p.id} className="flex flex-col rounded-2xl border border-[#ECECF1] bg-white p-5 shadow-sm"><div className="flex items-start justify-between"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#F0EDFA] text-sm font-bold text-[#8075C3]">{p.mark}</span><div><h2 className="font-semibold text-[#252432]">{p.name}</h2><span className={`text-xs ${attention ? 'text-amber-700' : conn ? 'text-emerald-700' : 'text-[#888894]'}`}>{attention ? 'Connection needs attention' : conn ? 'Connected' : 'Not connected'}</span></div></div>{conn && <ShieldCheck className={attention ? 'text-amber-600' : 'text-emerald-600'} size={19}/>}</div><p className="my-4 min-h-10 text-sm leading-relaxed text-[#777783]">{p.description}</p><a className="mb-4 inline-flex w-fit items-center gap-1 text-xs text-[#8075C3] hover:underline" href={p.url} target="_blank" rel="noreferrer">{p.link}<ExternalLink size={12}/></a>{conn && <p className="mb-4 rounded-lg bg-[#FAFAFC] px-3 py-2 text-xs text-[#777783]">Key: <span className="font-mono">{conn.maskedKey}</span></p>}<div className="mt-auto flex flex-wrap gap-2">{conn ? <><button disabled={busy} onClick={() => void test(p.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECF1] px-3 py-2 text-xs font-medium text-[#4C4A59] disabled:opacity-50"><RefreshCw size={13}/>Test</button><button onClick={() => { setActive(p.id); setKey(''); }} className="rounded-lg bg-[#8075C3] px-3 py-2 text-xs font-medium text-white">Replace key</button><button disabled={busy} onClick={() => void remove(p.id)} aria-label={`Remove ${p.name}`} className="rounded-lg border border-[#ECECF1] p-2 text-rose-600 disabled:opacity-50"><Trash2 size={14}/></button></> : <button onClick={() => { setActive(p.id); setKey(''); }} className="inline-flex items-center gap-1.5 rounded-lg bg-[#8075C3] px-3 py-2 text-xs font-medium text-white"><Plus size={14}/>Connect API key</button>}</div></article>; })}</div>}
    <div className="flex items-start gap-2 rounded-xl border border-[#ECECF1] bg-[#FAFAFC] p-4 text-xs leading-relaxed text-[#777783]"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#8075C3]"/>Keys are sent to the authenticated server over HTTPS and are never returned in full. Connections are checked against the provider before being saved.</div>
    {active && <div role="dialog" aria-modal="true" aria-labelledby="connect-title" className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"><div className="flex items-center justify-between"><h2 id="connect-title" className="text-lg font-semibold text-[#252432]">Connect {providers.find(p => p.id === active)?.name}</h2><button onClick={() => { setActive(null); setKey(''); }} aria-label="Close" className="rounded-lg p-2 text-[#777783]"><X size={18}/></button></div><p className="mt-2 text-sm text-[#777783]">Paste an API key. It will be tested before it is stored.</p><label htmlFor="provider-key" className="mt-5 block text-xs font-medium text-[#4C4A59]">API key</label><div className="mt-2 flex rounded-xl border border-[#DCD9E7] focus-within:border-[#8075C3]"><input id="provider-key" autoComplete="off" type={visible ? 'text' : 'password'} value={key} onChange={e => setKey(e.target.value)} className="min-w-0 flex-1 rounded-l-xl px-3 py-3 text-sm outline-none" placeholder="Paste your API key"/><button onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide key' : 'Show key'} className="px-3 text-[#777783]">{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><div className="mt-5 flex justify-end gap-2"><button disabled={busy} onClick={() => { setActive(null); setKey(''); }} className="rounded-xl border border-[#ECECF1] px-4 py-2.5 text-sm">Cancel</button><button disabled={busy || !key.trim()} onClick={() => void connect()} className="inline-flex items-center gap-2 rounded-xl bg-[#8075C3] px-4 py-2.5 text-sm text-white disabled:opacity-50">{busy && <Loader2 className="animate-spin" size={15}/>}Test &amp; Connect</button></div></div></div>}
  </section>;
}
