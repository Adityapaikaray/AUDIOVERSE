import { useState } from 'react';
import {
  Loader2,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { renderSfxRecipeToWav } from '../lib/audio-dsp';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  SFX_CATEGORIES,
  type GenerationRecord,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
  type SfxCategory,
  type SfxSynthesisRecipe,
} from '../types/studio';

interface SfxViewProps {
  isAuthenticated: boolean;
  projects: ProjectRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

const SFX_QUICK_PROMPTS: Record<SfxCategory, string[]> = {
  'Indian Street Ambience': ['Evening Indian street traffic hum with distant auto-rickshaw horn and ambient chatter'],
  'Railway Station Ambience': ['Indian railway platform ambience with rushing express train whoosh and metallic track clack'],
  'Market Ambience': ['Bustling Indian bazaar ambience with rhythmic wooden cart wheels and lively crowd texture'],
  'Monsoon Rain': ['Heavy Indian monsoon rain pouring on tin roof with deep rolling thunder'],
  'Village Atmosphere': ['Peaceful rural Indian dawn with gentle breeze through paddy fields and distant chirps'],
  'Temple Bells': ['Resonant brass Indian temple bell strike with warm metallic overtones and courtyard reverb'],
  'Festival Celebrations': ['Festive Indian celebration with bright fireworks whistle, crackle, and celebratory drum hit'],
  'Cricket Stadium Atmosphere': ['Roaring cricket stadium crowd wave building up after a sixer boundary'],
  'Traffic & City Ambience': ['Metro city flyover ambience with passing vehicles and low urban rumble'],
  'Nature & Wildlife': ['Lush Western Ghats forest rain mist with wind and echoing stream'],
  'Traditional Percussion': ['Crisp resonant tabla and dholak rhythmic accent strike'],
  Cinematic: ['Deep sub-bass cinematic riser leading into metallic impact'],
  Futuristic: ['Sci-fi plasma door unlocking with hydraulic hiss'],
};

export function SfxView({
  isAuthenticated,
  projects,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: SfxViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [category, setCategory] = useState<SfxCategory>('Temple Bells');
  const [prompt, setPrompt] = useState(SFX_QUICK_PROMPTS['Temple Bells'][0]);
  const [durationSec, setDurationSec] = useState(4.0);
  const [projectId, setProjectId] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [recipe, setRecipe] = useState<SfxSynthesisRecipe | null>(null);
  const [audioBase64, setAudioBase64] = useState('');
  const [renderedDuration, setRenderedDuration] = useState(0);

  const handleSynthesize = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (prompt.trim().length < 3) {
      onToast('error', 'Describe the sound effect you want to synthesize.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await authFetch('/api/sfx/recipe', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          category,
          durationSec,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to synthesize sound recipe.');

      const nextRecipe = json.recipe as SfxSynthesisRecipe;
      setRecipe(nextRecipe);

      const rendered = await renderSfxRecipeToWav(nextRecipe);
      setAudioBase64(rendered.audioBase64);
      setRenderedDuration(rendered.durationSec);

      setIsSaving(true);
      const saveRes = await authFetch('/api/generations/save-audio', {
        method: 'POST',
        body: JSON.stringify({
          type: 'sfx',
          title: nextRecipe.title || prompt.trim().slice(0, 48),
          prompt: prompt.trim(),
          category,
          durationSec: rendered.durationSec,
          audioBase64: rendered.audioBase64,
          projectId: projectId ? Number(projectId) : null,
          metadataJson: JSON.stringify({
            provider: json.provider || selectedProvider || 'byok',
            model: json.model || selectedModel || 'webaudio',
            layers: nextRecipe.layers.length,
          }),
        }),
      });
      const saveJson = await saveRes.json();
      if (saveRes.ok && saveJson.generation) {
        onGenerationCreated(saveJson.generation);
      }

      onToast('success', 'Original sound effect synthesized via BYOK AI + Web Audio DSP.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Sound synthesis failed.');
    } finally {
      setIsGenerating(false);
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Procedural Audio Design
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Sound Effects
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Synthesize original Indian ambiences, monsoon rain, temple bells, cricket crowds, and percussion via your BYOK AI key + Web Audio DSP.
        </p>
      </div>

      <ProviderSelectorBar
        capability="sfx"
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-2">
                Sound Effect Category
              </label>
              <div className="flex flex-wrap gap-2">
                {SFX_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setPrompt(SFX_QUICK_PROMPTS[cat][0]);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      category === cat
                        ? 'bg-[#8175C9] border-[#8175C9] text-white'
                        : 'bg-[#F8F8FB] border-[#ECECF1] text-[#777783] hover:text-[#252432] hover:border-[#B6A8E8]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Acoustic Description
              </label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={500}
                placeholder="Describe pitch movement, texture, environment, and transient impact..."
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-4 text-sm text-[#252432] placeholder-[#777783]/60 focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                    Target Duration
                  </span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {durationSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="studio-slider w-full mt-1"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Attach to Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                >
                  <option value="">History only</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <span className="text-xs text-[#777783] font-mono-tabular">
                24kHz Original Procedural WAV · Local Browser Render
              </span>
              <button
                type="button"
                disabled={isGenerating || isSaving}
                onClick={handleSynthesize}
                className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" strokeWidth={1.75} />
                    <span>Synthesize SFX</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <LuxuryAudioPlayer
            title={recipe?.title || 'Synthesized SFX Output'}
            subtitle={
              recipe?.summary || 'Generate a sound effect to inspect waveform and download WAV'
            }
            audioBase64={audioBase64}
            durationSec={renderedDuration}
            downloadName={recipe?.title || 'audioverse-sfx'}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 h-fit luxury-shadow">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
            <h2 className="text-base font-semibold text-[#252432]">Acoustic Synthesis Graph</h2>
          </div>

          {!recipe ? (
            <p className="text-sm text-[#777783] leading-relaxed">
              Every Indian ambience and sound effect is generated from scratch using layered oscillators, noise filters, and spatial decay—never copied from copyrighted recordings.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#777783] pb-2 border-b border-[#ECECF1]">
                <span>Algorithmic Reverb Mix</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {Math.round(recipe.reverbMix * 100)}%
                </span>
              </div>
              {recipe.layers.map((layer, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#252432]">
                      Layer {idx + 1} ·{' '}
                      {layer.kind === 'noise'
                        ? `${layer.noiseColor ?? 'pink'} noise`
                        : `${layer.waveform ?? 'sine'} osc`}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[#8175C9]">
                      {layer.startOffsetSec.toFixed(2)}s →{' '}
                      {(layer.startOffsetSec + layer.durationSec).toFixed(2)}s
                    </span>
                  </div>
                  <p className="text-[11px] text-[#777783] font-mono-tabular">
                    Freq {Math.round(layer.startFreq)}Hz → {Math.round(layer.endFreq)}Hz ·{' '}
                    {layer.filterType}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
