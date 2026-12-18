import { useEffect, useState } from 'react';
import { Loader2, Mic, Sparkles } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  LANGUAGES,
  VOICE_PRESETS,
  type GenerationRecord,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';

export type CreativeToolId =
  | 'podcast_creator'
  | 'audiobook_generator'
  | 'youtube_voiceover'
  | 'reels_audio';

interface CreativeToolMeta {
  format: 'podcast' | 'audiobook' | 'youtube' | 'reels';
  title: string;
  eyebrow: string;
  description: string;
  defaultTopic: string;
  defaultTone: string;
  defaultScript: string;
  defaultLanguage: string;
  isDialogue: boolean;
}

const TOOL_META: Record<CreativeToolId, CreativeToolMeta> = {
  podcast_creator: {
    format: 'podcast',
    title: 'Podcast Creator',
    eyebrow: 'Dual-Speaker Studio',
    description:
      'Draft natural two-host conversations and render dual-speaker podcast episodes with expressive breath and backchannel cues.',
    defaultTopic: 'How regional Indian creators are using multilingual audio AI for storytelling',
    defaultTone: 'Warm, intelligent conversational dialogue',
    defaultLanguage: 'hi-IN',
    isDialogue: true,
    defaultScript:
      'Ananya: नमस्ते दोस्तों! <breath> आज के episode में हम बात कर रहे हैं कि Indian creators अपनी regional language में world-class podcasts कैसे बना रहे हैं।\nAarav: |yeah| बिल्कुल सही कहा Ananya। जब कहानी अपनी भाषा में सुनाई जाए, तो listeners का connection दोगुना हो जाता है।',
  },
  audiobook_generator: {
    format: 'audiobook',
    title: 'Audiobook Generator',
    eyebrow: 'Long-Form Storytelling',
    description:
      'Shape literary chapters with evocative narrative rhythm and record warm studio audiobook narration.',
    defaultTopic: 'Chapter 1: A quiet monsoon train journey across the Eastern Ghats at twilight',
    defaultTone: 'Unhurried, atmospheric literary narrator',
    defaultLanguage: 'en-IN',
    isDialogue: false,
    defaultScript:
      'Rain traced silver lines along the compartment window as the evening train climbed gently toward the misty hills. Inside, the steady rhythm of iron on steel felt like an invitation to remember stories long left untold.',
  },
  youtube_voiceover: {
    format: 'youtube',
    title: 'YouTube Voiceover',
    eyebrow: 'Creator Narration',
    description:
      'Write high-retention opening hooks and clear explainer scripts, then generate crisp narration ready for your video timeline.',
    defaultTopic: '3 studio microphone and acoustic tricks to make home voiceovers sound professional',
    defaultTone: 'Engaging, crisp Indian tech YouTuber',
    defaultLanguage: 'hi-IN',
    isDialogue: false,
    defaultScript:
      'क्या आपकी YouTube video में visuals तो शानदार हैं, लेकिन audio अभी भी flat लगता है? आज हम जानेंगे तीन ऐसे studio techniques जो सिर्फ पाँच मिनट में आपकी आवाज़ को broadcast quality बना देंगे!',
  },
  reels_audio: {
    format: 'reels',
    title: 'Reels Audio Creator',
    eyebrow: 'Short-Form Vertical Hooks',
    description:
      'Create fast, energetic 15s–45s multilingual voiceovers crafted for Instagram Reels and YouTube Shorts.',
    defaultTopic: 'Why morning silence improves creative focus for designers and musicians',
    defaultTone: 'Punchy, energetic short-form creator',
    defaultLanguage: 'en-IN',
    isDialogue: false,
    defaultScript:
      'Stop scrolling for ten seconds. Before you check a single notification tomorrow morning, give your ears five minutes of complete quiet—you will hear every creative idea twice as clearly.',
  },
};

interface CreativeStudioToolViewProps {
  toolId: CreativeToolId;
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

export function CreativeStudioToolView({
  toolId,
  isAuthenticated,
  projects,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: CreativeStudioToolViewProps) {
  const meta = TOOL_META[toolId];
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [topic, setTopic] = useState(meta.defaultTopic);
  const [tone, setTone] = useState(meta.defaultTone);
  const [language, setLanguage] = useState(meta.defaultLanguage);
  const [durationSec, setDurationSec] = useState(30);
  const [hostOne, setHostOne] = useState('Ananya');
  const [hostTwo, setHostTwo] = useState('Aarav');
  const [voiceOne, setVoiceOne] = useState('Kore');
  const [voiceTwo, setVoiceTwo] = useState('Puck');
  const [projectId, setProjectId] = useState('');

  const [title, setTitle] = useState(meta.title);
  const [script, setScript] = useState(meta.defaultScript);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [audioBase64, setAudioBase64] = useState('');
  const [audioDuration, setAudioDuration] = useState(0);

  useEffect(() => {
    setTopic(meta.defaultTopic);
    setTone(meta.defaultTone);
    setLanguage(meta.defaultLanguage);
    setTitle(meta.title);
    setScript(meta.defaultScript);
    setDeliveryNotes('');
    setErrorMessage('');
    setAudioBase64('');
    setAudioDuration(0);
  }, [toolId, meta]);

  const handleDraftScript = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (topic.trim().length < 3) {
      onToast('error', 'Describe a topic or story premise first.');
      return;
    }
    setIsDrafting(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/creative/script', {
        method: 'POST',
        body: JSON.stringify({
          format: meta.format,
          topic: topic.trim(),
          language,
          tone,
          durationSec,
          hostOne,
          hostTwo,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to draft script.');
      setTitle(json.title || meta.title);
      setScript(json.script || '');
      setDeliveryNotes(json.deliveryNotes || '');
      onToast('success', 'Script drafted. Review or refine lines before rendering audio.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Script drafting failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsDrafting(false);
    }
  };

  const handleRenderAudio = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (script.trim().length < 2) {
      onToast('error', 'Script cannot be empty.');
      return;
    }
    setIsGeneratingAudio(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: meta.isDialogue ? 'dialogue' : 'single',
          title: title.trim() || meta.title,
          text: script.trim(),
          voice: voiceOne,
          language,
          stylePrompt: deliveryNotes || tone,
          secondarySpeaker: meta.isDialogue ? hostTwo : undefined,
          secondaryVoice: meta.isDialogue ? voiceTwo : undefined,
          secondaryStyle: meta.isDialogue ? tone : undefined,
          projectId: projectId ? Number(projectId) : null,
          useVoiceDesignModel: meta.isDialogue,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Audio generation failed.');
      onGenerationCreated(json.generation);
      setAudioBase64(json.generation.audioBase64);
      setAudioDuration(json.generation.durationSec);
      onToast('success', `${meta.title} audio generated and saved.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Audio generation failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {meta.eyebrow}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {meta.title}
        </h1>
        <p className="text-sm text-[#777783] mt-1">{meta.description}</p>
      </div>

      <ProviderSelectorBar
        capability={meta.isDialogue ? 'dialogue' : 'creative_script'}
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
          {/* AI Script Drafting Box */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#252432]">1. Draft Script with AI</h2>
              <button
                type="button"
                disabled={isDrafting}
                onClick={handleDraftScript}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F0EDFA] hover:bg-[#8175C9] text-[#8175C9] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isDrafting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                )}
                <span>{isDrafting ? 'Drafting...' : 'Generate Script Draft'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Topic or Story Premise
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Tone & Direction
                </label>
                <input
                  type="text"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                />
              </div>
            </div>
          </div>

          {/* Script Editor & Synthesis */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 className="text-base font-semibold text-[#252432]">2. Edit & Synthesize Audio</h2>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Clip title"
                className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3 py-2 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9] w-full sm:w-56"
              />
            </div>

            <textarea
              rows={8}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              maxLength={4000}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 text-[15px] text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
            />

            {deliveryNotes && (
              <p className="text-xs text-[#777783]">
                Direction cue: <span className="text-[#252432]">{deliveryNotes}</span>
              </p>
            )}

            {errorMessage && (
              <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <span className="text-xs font-mono-tabular text-[#777783]">
                {script.length}/4000 characters
              </span>
              <button
                type="button"
                disabled={isGeneratingAudio}
                onClick={handleRenderAudio}
                className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isGeneratingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" strokeWidth={1.75} />
                    <span>Render Studio Audio</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <LuxuryAudioPlayer
            title={title || meta.title}
            subtitle={
              audioBase64
                ? `${language} · ${audioDuration}s · Saved to cloud library`
                : 'Render your script above to inspect waveform and export WAV'
            }
            audioBase64={audioBase64}
            durationSec={audioDuration}
            downloadName={title || toolId}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        {/* Configuration Panel */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <h2 className="text-base font-semibold text-[#252432]">Cast & Target Locale</h2>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          {toolId === 'reels_audio' && (
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Target Reel Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[15, 30, 45].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setDurationSec(sec)}
                    className={`py-2 rounded-xl text-xs font-mono-tabular font-medium border transition-colors ${
                      durationSec === sec
                        ? 'bg-[#8175C9] border-[#8175C9] text-white'
                        : 'bg-[#FAFAFC] border-[#ECECF1] text-[#252432]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              {meta.isDialogue ? 'Host 1 Name & Voice' : 'Narrator Voice'}
            </label>
            {meta.isDialogue && (
              <input
                type="text"
                value={hostOne}
                onChange={(e) => setHostOne(e.target.value)}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2 text-xs text-[#252432] mb-2"
                placeholder="Host 1 name"
              />
            )}
            <select
              value={voiceOne}
              onChange={(e) => setVoiceOne(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
            >
              {VOICE_PRESETS.map((v) => (
                <option key={v.id} value={v.voiceKey}>
                  {v.name} ({v.gender})
                </option>
              ))}
            </select>
          </div>

          {meta.isDialogue && (
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Host 2 Name & Voice
              </label>
              <input
                type="text"
                value={hostTwo}
                onChange={(e) => setHostTwo(e.target.value)}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2 text-xs text-[#252432] mb-2"
                placeholder="Host 2 name"
              />
              <select
                value={voiceTwo}
                onChange={(e) => setVoiceTwo(e.target.value)}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
              >
                {VOICE_PRESETS.map((v) => (
                  <option key={v.id} value={v.voiceKey}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Save to Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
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
      </div>
    </div>
  );
}
