import { useState } from 'react';
import {
  Heart,
  Info,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  INDIAN_VOICE_STYLES,
  LANGUAGES,
  VOICE_PRESETS,
  type CustomVoiceRecord,
  type IndianRegion,
  type NavViewId,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';

interface VoicesViewProps {
  initialSection?: 'library' | 'studio';
  isAuthenticated: boolean;
  favoriteVoiceIds: string[];
  customVoices: CustomVoiceRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onToggleFavoriteLocal: (voiceId: string, favorited: boolean) => void;
  onCustomVoiceAdded: (voice: CustomVoiceRecord) => void;
  onCustomVoiceDeleted: (id: number) => void;
  onPlayTrack: (track: ActiveAudioTrack) => void;
  onNavigate: (view: NavViewId) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

const REGION_TABS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Regions' },
  { id: 'North India', label: 'North India' },
  { id: 'East India', label: 'East India' },
  { id: 'South India', label: 'South India' },
  { id: 'West India', label: 'West India' },
  { id: 'Northeast India', label: 'Northeast India' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'custom', label: 'Custom Personas' },
];

export function VoicesView({
  initialSection = 'library',
  isAuthenticated,
  favoriteVoiceIds,
  customVoices,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onToggleFavoriteLocal,
  onCustomVoiceAdded,
  onCustomVoiceDeleted,
  onPlayTrack,
  onNavigate,
  onToast,
  onRequireAuth,
}: VoicesViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [filterTab, setFilterTab] = useState<string>(
    initialSection === 'studio' ? 'custom' : 'all',
  );
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  // Voice Design form
  const [newName, setNewName] = useState('');
  const [newBaseVoice, setNewBaseVoice] = useState('Kore');
  const [newLanguage, setNewLanguage] = useState('hi-IN');
  const [newStylePrompt, setNewStylePrompt] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  const filteredPresets = VOICE_PRESETS.filter((v) => {
    if (filterTab === 'favorites' && !favoriteVoiceIds.includes(v.id)) return false;
    if (filterTab === 'custom') return false;
    if (
      filterTab !== 'all' &&
      filterTab !== 'favorites' &&
      v.region !== (filterTab as IndianRegion)
    ) {
      return false;
    }
    if (specialtyFilter !== 'All' && v.specialty !== specialtyFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        v.tone.toLowerCase().includes(q) ||
        v.accent.toLowerCase().includes(q) ||
        v.specialty.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handlePreview = async (
    id: string,
    voiceKey: string,
    name: string,
    sampleLine: string,
    language = 'hi-IN',
    stylePrompt = 'Clear, natural Indian studio delivery',
  ) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setPreviewingId(id);
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          text: sampleLine,
          voice: voiceKey,
          language,
          stylePrompt,
          isPreview: true,
          analyticsCategory: 'Indian Voice Studio',
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Preview failed.');
      onPlayTrack({
        id: `preview-${id}`,
        title: `${name} — Voice Sample`,
        subtitle: `${voiceKey} · ${language}`,
        audioBase64: json.audioBase64,
        durationSec: json.durationSec,
      });
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Preview failed.');
    } finally {
      setPreviewingId(null);
    }
  };

  const handleToggleFavorite = async (voiceId: string) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    try {
      const res = await authFetch('/api/voices/favorite', {
        method: 'POST',
        body: JSON.stringify({ voiceId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update favorite.');
      onToggleFavoriteLocal(voiceId, Boolean(json.favorited));
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update favorite.');
    }
  };

  const handleCreateCustomVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!newName.trim() || !newStylePrompt.trim()) {
      onToast('error', 'Provide a persona name and vocal style prompt.');
      return;
    }
    setIsSavingCustom(true);
    try {
      const res = await authFetch('/api/voices/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          baseVoice: newBaseVoice,
          language: newLanguage,
          stylePrompt: newStylePrompt.trim(),
          description: newDescription.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save custom voice.');
      onCustomVoiceAdded(json.voice);
      setNewName('');
      setNewStylePrompt('');
      setNewDescription('');
      onToast('success', 'Custom Indian voice persona saved.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to save custom voice.');
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleDeleteCustom = async (id: number) => {
    try {
      const res = await authFetch(`/api/voices/custom/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete voice persona.');
      onCustomVoiceDeleted(id);
      onToast('info', 'Custom voice persona removed.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete persona.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {initialSection === 'studio' ? 'Persona Design & Consent' : 'Regional Voice Catalog'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {initialSection === 'studio' ? 'Voice Studio' : 'Voice Library'}
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Verified studio voices organized across North, East, South, West, and Northeast India with custom persona design.
        </p>
      </div>

      <ProviderSelectorBar
        capability={initialSection === 'studio' ? 'voice_design' : 'tts'}
        selectedProvider={selectedProvider}
        selectedModel={selectedModel}
        onChangeProvider={setSelectedProvider}
        onChangeModel={setSelectedModel}
        connections={providerConnections}
        preferences={providerPreferences}
        isAuthenticated={isAuthenticated}
        onOpenConnections={onOpenConnections}
        onSignIn={onRequireAuth}
      />

      {/* Regional Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#ECECF1] w-fit max-w-full luxury-shadow">
        {REGION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filterTab === tab.id
                ? 'bg-[#8175C9] text-white'
                : 'text-[#777783] hover:text-[#252432]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Read-Only Voice Cloning Preview Banner */}
      <div className="rounded-2xl bg-white border border-[#B99A70]/40 p-4 sm:p-5 flex items-start gap-3.5 luxury-shadow">
        <ShieldCheck className="w-5 h-5 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.6} />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#252432]">
            Voice Cloning & Speaker Consent Authorization — Read-Only Preview
          </p>
          <p className="text-xs text-[#777783] leading-relaxed">
            Biometric voice cloning requires explicit speaker authorization, recorded consent phrase verification, and enterprise identity checks. Regional voices shown here use verified Gemini TTS metadata without stereotype-based accent assignment.
          </p>
        </div>
      </div>

      {filterTab !== 'custom' && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#777783] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.6} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voices by region, language, or specialty..."
              className="w-full rounded-xl bg-white border border-[#ECECF1] pl-10 pr-4 py-2.5 text-sm text-[#252432] placeholder-[#777783]/60 focus:outline-none focus:border-[#8175C9]"
            />
          </div>
          <select
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            className="rounded-xl bg-white border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
          >
            <option value="All">All Specialties</option>
            {INDIAN_VOICE_STYLES.map((st) => (
              <option key={st.id} value={st.label}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Preset Voices Grid */}
      {filterTab !== 'custom' && (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPresets.map((voice) => {
            const isFav = favoriteVoiceIds.includes(voice.id);
            const isBusy = previewingId === voice.id;
            return (
              <div
                key={voice.id}
                className="rounded-2xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] p-4 sm:p-6 flex flex-col justify-between gap-4 transition-all luxury-shadow"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                        {voice.region} · {voice.gender}
                      </p>
                      <h2 className="text-base font-semibold text-[#252432] mt-0.5">
                        {voice.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(voice.id)}
                      className={`p-2 rounded-xl border transition-colors ${
                        isFav
                          ? 'border-[#8175C9]/40 bg-[#F4F2FB] text-[#8175C9]'
                          : 'border-[#ECECF1] bg-[#F8F8FB] text-[#777783] hover:text-[#252432]'
                      }`}
                      aria-label={isFav ? `Unfavorite ${voice.name}` : `Favorite ${voice.name}`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} strokeWidth={1.6} />
                    </button>
                  </div>
                  <p className="text-xs font-medium text-[#8175C9]">{voice.specialty}</p>
                  <p className="text-sm text-[#252432] leading-relaxed">{voice.tone}</p>
                  <p className="text-xs text-[#777783]">
                    {voice.accent} · {voice.tags.join(' · ')}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[#ECECF1]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handlePreview(
                        voice.id,
                        voice.voiceKey,
                        voice.name,
                        voice.sampleLine,
                        voice.language,
                      )
                    }
                    className="flex-1 py-2 min-h-[40px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                    )}
                    <span>Preview Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tts')}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white transition-colors"
                  >
                    Use in TTS
                  </button>
                </div>
              </div>
            );
          })}
          {filteredPresets.length === 0 && (
            <div className="col-span-full rounded-2xl bg-white border border-[#ECECF1] p-8 text-center">
              <p className="text-sm text-[#777783]">No voices matched your regional or specialty filter.</p>
            </div>
          )}
        </section>
      )}

      {/* Custom Voice Design Builder & Saved Personas */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1">
        <form
          onSubmit={handleCreateCustomVoice}
          className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
            <h2 className="text-base font-semibold text-[#252432]">
              Indian Voice Design Persona Builder
            </h2>
          </div>
          <p className="text-xs text-[#777783]">
            Save custom regional vocal direction prompts for Gemini 3.8 Flash TTS narration.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
                Persona Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Odia Morning Educator"
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
                Base Voice Timbre
              </label>
              <select
                value={newBaseVoice}
                onChange={(e) => setNewBaseVoice(e.target.value)}
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
              >
                {VOICE_PRESETS.map((v) => (
                  <option key={v.id} value={v.voiceKey}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Language
            </label>
            <select
              value={newLanguage}
              onChange={(e) => setNewLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Vocal Direction Prompt
            </label>
            <textarea
              rows={3}
              value={newStylePrompt}
              onChange={(e) => setNewStylePrompt(e.target.value)}
              placeholder="e.g. Warm, reassuring Indian documentary presenter with unhurried pacing"
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Notes
            </label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Best for regional explainer videos"
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            />
          </div>

          <button
            type="submit"
            disabled={isSavingCustom}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isSavingCustom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" strokeWidth={1.75} />}
            <span>Save Voice Persona</span>
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
          <h2 className="text-base font-semibold text-[#252432]">Your Saved Voice Personas</h2>
          {customVoices.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Info className="w-5 h-5 text-[#777783] mx-auto" strokeWidth={1.5} />
              <p className="text-sm text-[#777783]">
                No custom voice personas yet. Create one using the builder to reuse it across Indian TTS studios.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {customVoices.map((cv) => (
                <div
                  key={cv.id}
                  className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-medium text-[#252432]">{cv.name}</p>
                    <p className="text-xs text-[#777783]">
                      Base: {cv.baseVoice} · {cv.language}
                    </p>
                    <p className="text-xs text-[#252432]/85">{cv.stylePrompt}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handlePreview(
                          `custom-${cv.id}`,
                          cv.baseVoice,
                          cv.name,
                          'नमस्कार, यह AUDIOVERSE AI का कस्टम वॉयस प्रिव्यू है।',
                          cv.language,
                          cv.stylePrompt,
                        )
                      }
                      className="p-2 rounded-xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] text-[#252432]"
                      aria-label={`Preview ${cv.name}`}
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(cv.id)}
                      className="p-2 rounded-xl bg-white border border-[#ECECF1] hover:border-[#C84655]/40 text-[#777783] hover:text-[#C84655]"
                      aria-label={`Delete ${cv.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
