import { useState } from 'react';
import {
  Download,
  Play,
  Search,
  Sliders,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { downloadBase64Wav } from '../lib/audio-dsp';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import type { GenerationRecord, ProjectRecord } from '../types/studio';

interface HistoryViewProps {
  generations: GenerationRecord[];
  projects: ProjectRecord[];
  onPlayTrack: (track: ActiveAudioTrack) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onGenerationDeleted: (id: number) => void;
  onGenerationUpdated: (gen: GenerationRecord) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
}

function getProviderLabel(g: GenerationRecord): string {
  try {
    const parsed = JSON.parse(g.metadataJson || '{}') as Record<string, unknown>;
    const provider = typeof parsed.provider === 'string' ? parsed.provider : '';
    const model = typeof parsed.model === 'string' ? parsed.model : '';
    if (provider && model) return `${provider} · ${model}`;
    if (provider) return provider;
    if (typeof parsed.engine === 'string') return parsed.engine;
  } catch {
    // ignore malformed metadata
  }
  return g.language || 'WAV Audio';
}

export function HistoryView({
  generations,
  projects,
  onPlayTrack,
  onOpenInEditor,
  onGenerationDeleted,
  onGenerationUpdated,
  onToast,
}: HistoryViewProps) {
  const [filterType, setFilterType] = useState<'all' | 'tts' | 'sfx' | 'mix'>('all');
  const [search, setSearch] = useState('');

  const filtered = generations.filter((g) => {
    if (filterType !== 'all' && g.type !== filterType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        g.title.toLowerCase().includes(q) ||
        g.prompt.toLowerCase().includes(q) ||
        g.voiceName.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleAssignProject = async (genId: number, projVal: string) => {
    try {
      const res = await authFetch(`/api/generations/${genId}/project`, {
        method: 'PATCH',
        body: JSON.stringify({ projectId: projVal ? Number(projVal) : null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update project.');
      onGenerationUpdated(json.generation);
      onToast('success', 'Project assignment updated.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/generations/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete generation.');
      onGenerationDeleted(id);
      onToast('info', 'Generation removed from history.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
            Archive & Exports
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
            History
          </h1>
          <p className="text-sm text-[#777783] mt-1">
            Replay, organize, re-edit, or export every audio asset you have produced.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#ECECF1] self-start luxury-shadow max-w-full">
          {[
            { id: 'all', label: 'All' },
            { id: 'tts', label: 'Speech' },
            { id: 'sfx', label: 'SFX' },
            { id: 'mix', label: 'Mixes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as 'all' | 'tts' | 'sfx' | 'mix')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-[#8175C9] text-white'
                  : 'text-[#777783] hover:text-[#252432]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#777783] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.6} />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search titles, scripts, or voices..."
          className="w-full rounded-xl bg-white border border-[#ECECF1] pl-10 pr-4 py-2.5 text-sm text-[#252432] placeholder-[#777783]/60 focus:outline-none focus:border-[#8175C9]"
        />
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] overflow-hidden luxury-shadow">
        {filtered.length === 0 ? (
          <div className="p-10 sm:p-12 text-center">
            <p className="text-sm text-[#777783]">No matching audio generations found.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-[#ECECF1]">
              {filtered.map((g) => (
                <div key={g.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={!g.audioBase64}
                      onClick={() =>
                        onPlayTrack({
                          id: `hist-mob-${g.id}`,
                          title: g.title,
                          subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s`,
                          audioBase64: g.audioBase64,
                          durationSec: g.durationSec,
                        })
                      }
                      className="w-10 h-10 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:bg-[#8175C9] hover:text-white text-[#252432] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                      aria-label={`Play ${g.title}`}
                    >
                      <Play className="w-4 h-4 ml-0.5" strokeWidth={1.6} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#252432] truncate">{g.title}</p>
                      <p className="text-xs text-[#777783] line-clamp-1 mt-0.5">{g.prompt}</p>
                      <p className="text-[11px] font-mono-tabular text-[#777783] mt-1">
                        {g.type.toUpperCase()} · {g.voiceName || g.category || 'Studio'} ·{' '}
                        {g.durationSec.toFixed(1)}s · {getProviderLabel(g)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <select
                      value={g.projectId ?? ''}
                      onChange={(e) => handleAssignProject(g.id, e.target.value)}
                      aria-label={`Assign project for ${g.title}`}
                      className="min-h-[38px] flex-1 min-w-[140px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-2.5 py-1.5 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9]"
                    >
                      <option value="">Unassigned</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {g.audioBase64 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInEditor({
                                id: `hist-mob-edit-${g.id}`,
                                title: g.title,
                                subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s`,
                                audioBase64: g.audioBase64,
                                durationSec: g.durationSec,
                              })
                            }
                            className="w-10 h-10 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-[#8175C9] flex items-center justify-center"
                            aria-label={`Edit ${g.title}`}
                          >
                            <Sliders className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadBase64Wav(g.audioBase64, g.title)}
                            className="w-10 h-10 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-[#252432] flex items-center justify-center"
                            aria-label={`Download ${g.title}`}
                          >
                            <Download className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(g.id)}
                        className="w-10 h-10 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#C84655]/40 text-[#777783] hover:text-[#C84655] flex items-center justify-center"
                        aria-label={`Delete ${g.title}`}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#ECECF1] bg-[#F8F8FB] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                    <th className="py-3.5 px-5 font-medium">Clip</th>
                    <th className="py-3.5 px-4 font-medium">Engine</th>
                    <th className="py-3.5 px-4 font-medium">Project</th>
                    <th className="py-3.5 px-4 font-medium text-right">Duration</th>
                    <th className="py-3.5 px-4 font-medium text-right">Provider / Model</th>
                    <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECF1] text-sm">
                  {filtered.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F8F8FB]/70 transition-colors">
                      <td className="py-3.5 px-5 max-w-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={!g.audioBase64}
                            onClick={() =>
                              onPlayTrack({
                                id: `hist-${g.id}`,
                                title: g.title,
                                subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s`,
                                audioBase64: g.audioBase64,
                                durationSec: g.durationSec,
                              })
                            }
                            className="w-8 h-8 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:bg-[#8175C9] hover:text-white hover:border-[#8175C9] text-[#252432] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                            aria-label={`Play ${g.title}`}
                          >
                            <Play className="w-3.5 h-3.5 ml-0.5" strokeWidth={1.6} />
                          </button>
                          <div className="min-w-0">
                            <p className="font-medium text-[#252432] truncate">{g.title}</p>
                            <p className="text-xs text-[#777783] truncate">{g.prompt}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#777783] whitespace-nowrap">
                        {g.type.toUpperCase()} · {g.voiceName || g.category || 'Studio'}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={g.projectId ?? ''}
                          onChange={(e) => handleAssignProject(g.id, e.target.value)}
                          className="rounded-lg bg-[#F8F8FB] border border-[#ECECF1] px-2.5 py-1.5 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9]"
                        >
                          <option value="">Unassigned</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-[#252432]">
                        {g.durationSec.toFixed(1)}s
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-[#777783] whitespace-nowrap">
                        {getProviderLabel(g)}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {g.audioBase64 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenInEditor({
                                    id: `hist-edit-${g.id}`,
                                    title: g.title,
                                    subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s`,
                                    audioBase64: g.audioBase64,
                                    durationSec: g.durationSec,
                                  })
                                }
                                className="p-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-[#8175C9]"
                                aria-label={`Edit ${g.title}`}
                              >
                                <Sliders className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadBase64Wav(g.audioBase64, g.title)}
                                className="p-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-[#252432]"
                                aria-label={`Download ${g.title}`}
                              >
                                <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(g.id)}
                            className="p-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#C84655]/40 text-[#777783] hover:text-[#C84655]"
                            aria-label={`Delete ${g.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
