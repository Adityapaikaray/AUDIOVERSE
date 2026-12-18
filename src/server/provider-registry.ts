export type ProviderId = 'gemini' | 'openai' | 'elevenlabs';

export type ProviderCapabilityId =
  | 'tts'
  | 'dialogue'
  | 'speech_to_speech'
  | 'voice_cloning'
  | 'voice_design'
  | 'sfx'
  | 'music'
  | 'transcription'
  | 'translation'
  | 'creative_script'
  | 'script_prepare';

export type CapabilitySupportStatus =
  | 'supported'
  | 'unsupported'
  | 'requires_model'
  | 'requires_permission'
  | 'unverified';

export interface ProviderModelOption {
  id: string;
  label: string;
  notes: string;
}

export interface ProviderCapabilityEntry {
  status: CapabilitySupportStatus;
  defaultModel: string;
  models: ProviderModelOption[];
  note: string;
}

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  shortName: string;
  description: string;
  keyHint: string;
  docsUrl: string;
  capabilities: Record<ProviderCapabilityId, ProviderCapabilityEntry>;
}

export const ALL_PROVIDER_IDS: ProviderId[] = ['gemini', 'openai', 'elevenlabs'];

export const ALL_CAPABILITIES: Array<{
  id: ProviderCapabilityId;
  label: string;
  description: string;
}> = [
  { id: 'tts', label: 'Text-to-Speech', description: 'Single-speaker multilingual studio speech synthesis' },
  { id: 'dialogue', label: 'Multi-Speaker Dialogue', description: 'Dual-host podcast & screenplay alternating voices' },
  { id: 'sfx', label: 'Sound Effects (SFX)', description: 'AI acoustic synthesis recipe & foley planning' },
  { id: 'transcription', label: 'Audio Transcription', description: 'Speech-to-text across English & Indian languages' },
  { id: 'translation', label: 'Localization & Dubbing', description: 'Spoken-cadence translation into target scripts' },
  { id: 'creative_script', label: 'Creative Scriptwriter', description: 'Podcast, audiobook, YouTube & Reels scripting' },
  { id: 'script_prepare', label: 'Script & Phonetic Assistant', description: 'Transliteration, code-switching & narration drafts' },
  { id: 'voice_design', label: 'Voice Design', description: 'Instruction-steered bespoke narrator persona' },
  { id: 'voice_cloning', label: 'Instant Voice Cloning', description: 'Clone from reference audio sample' },
  { id: 'speech_to_speech', label: 'Speech-to-Speech', description: 'Direct voice conversion on uploaded voice tracks' },
  { id: 'music', label: 'Generative Music API', description: 'Direct generative music tracks via external API' },
];

export const PROVIDER_REGISTRY: Record<ProviderId, ProviderDefinition> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    description: 'Native Indian multilingual TTS, multi-speaker dialogue, transcription, localization & script intelligence.',
    keyHint: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    capabilities: {
      tts: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-lite-tts',
        models: [
          { id: 'gemini-3.8-flash-lite-tts', label: 'Gemini Flash-Lite TTS', notes: 'Fast low-latency multilingual TTS' },
          { id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Expressive studio voice & style nuance' },
        ],
        note: 'Full native support for 13+ Indian & global languages.',
      },
      dialogue: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-tts',
        models: [
          { id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Multi-speaker screenplay dialogue' },
        ],
        note: 'Dual-speaker alternating podcast and screenplay synthesis.',
      },
      voice_design: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-tts',
        models: [
          { id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Fine-grained vocal & pacing instructions' },
        ],
        note: 'Supports expressive style prompts and custom voice profiles.',
      },
      sfx: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [
          { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Plans multi-layer Web Audio acoustic recipes' },
        ],
        note: 'Generates deterministic multi-layer Web Audio synthesis recipes.',
      },
      transcription: {
        status: 'supported',
        defaultModel: 'gemini-3.5-transcribe',
        models: [
          { id: 'gemini-3.5-transcribe', label: 'Gemini 3.5 Transcribe', notes: 'Timestamped native-script transcription' },
        ],
        note: 'Supports native Indian scripts and optional [MM:SS] timestamps.',
      },
      translation: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [
          { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Spoken-cadence localization' },
        ],
        note: 'Translates scripts with natural spoken rhythm adaptation.',
      },
      creative_script: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [
          { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Podcast, audiobook, Reels & YouTube' },
        ],
        note: 'Generates structured single and dual-speaker audio scripts.',
      },
      script_prepare: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [
          { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Transliteration & script prep' },
        ],
        note: 'Romanized-to-native Indian script prep & code-switching.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not wired for external Gemini API calls; use built-in Browser Audio DSP.',
      },
      voice_cloning: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not supported on standard Gemini API keys.',
      },
      music: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Standard Gemini API keys do not invoke generative music here; use the Browser Acoustic Stems synthesizer.',
      },
    },
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    description: 'GPT-4o Mini TTS, Whisper audio transcription, SFX recipe planning, translation & script generation.',
    keyHint: 'sk-proj-... or sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    capabilities: {
      tts: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini-tts',
        models: [
          { id: 'gpt-4o-mini-tts', label: 'GPT-4o Mini TTS', notes: 'Instruction-steered natural speech' },
          { id: 'tts-1', label: 'TTS-1', notes: 'Standard low-latency speech' },
          { id: 'tts-1-hd', label: 'TTS-1 HD', notes: 'Higher fidelity single-speaker audio' },
        ],
        note: 'Single-speaker WAV synthesis across Alloy, Echo, Fable, Onyx, Nova, Shimmer.',
      },
      dialogue: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'OpenAI speech endpoint is single-speaker; connect Gemini for dual-speaker dialogue.',
      },
      voice_design: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Preset voices only via /v1/audio/speech.',
      },
      sfx: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [
          { id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Plans multi-layer Web Audio acoustic recipes' },
        ],
        note: 'Generates multi-layer Web Audio acoustic synthesis recipes.',
      },
      transcription: {
        status: 'supported',
        defaultModel: 'whisper-1',
        models: [
          { id: 'whisper-1', label: 'Whisper-1', notes: 'Multilingual speech recognition' },
        ],
        note: 'Transcribes WAV/MP3 uploads via OpenAI Whisper-1.',
      },
      translation: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [
          { id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Structured spoken translation' },
        ],
        note: 'Adapts source scripts into target languages for narration.',
      },
      creative_script: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [
          { id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Structured podcast & narration drafts' },
        ],
        note: 'Creates studio narration and dialogue scripts.',
      },
      script_prepare: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [
          { id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Transliteration & script prep' },
        ],
        note: 'Refines code-switched and native Indian narration scripts.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not wired for external OpenAI calls; use built-in Browser Audio DSP.',
      },
      voice_cloning: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Custom voice cloning is not exposed on public OpenAI API keys.',
      },
      music: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'OpenAI does not provide a generative music audio endpoint.',
      },
    },
  },
  elevenlabs: {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    shortName: 'ElevenLabs',
    description: 'High-fidelity Eleven Multilingual v2 & Flash v2.5 speech synthesis using your own ElevenLabs key.',
    keyHint: 'sk_...',
    docsUrl: 'https://elevenlabs.io/app/settings/api-keys',
    capabilities: {
      tts: {
        status: 'supported',
        defaultModel: 'eleven_multilingual_v2',
        models: [
          { id: 'eleven_multilingual_v2', label: 'Eleven Multilingual v2', notes: 'Rich multilingual studio fidelity' },
          { id: 'eleven_flash_v2_5', label: 'Eleven Flash v2.5', notes: 'Ultra-low latency 32-language model' },
          { id: 'eleven_turbo_v2_5', label: 'Eleven Turbo v2.5', notes: 'Balanced quality and speed' },
        ],
        note: 'Requires text_to_speech permission on your ElevenLabs API key.',
      },
      dialogue: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Multi-speaker screenplay routing requires Gemini in this studio.',
      },
      voice_design: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Voice Design API is not wired in this release.',
      },
      sfx: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Web Audio SFX recipe planning requires Gemini or OpenAI.',
      },
      transcription: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Transcription requires Gemini or OpenAI Whisper.',
      },
      translation: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Script translation requires Gemini or OpenAI.',
      },
      creative_script: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Creative script generation requires Gemini or OpenAI.',
      },
      script_prepare: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Script transliteration & prep requires Gemini or OpenAI.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not wired in this release; use built-in Browser Audio DSP.',
      },
      voice_cloning: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Voice cloning upload is not enabled in this release.',
      },
      music: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not supported on standard ElevenLabs speech keys here.',
      },
    },
  },
};

export function isValidProviderId(value: unknown): value is ProviderId {
  return value === 'gemini' || value === 'openai' || value === 'elevenlabs';
}

export function isProviderCapabilitySupported(
  provider: ProviderId,
  capability: ProviderCapabilityId,
): boolean {
  const entry = PROVIDER_REGISTRY[provider]?.capabilities[capability];
  return Boolean(entry && (entry.status === 'supported' || entry.status === 'requires_model' || entry.status === 'requires_permission'));
}

export function getCompatibleProvidersForCapability(
  capability: ProviderCapabilityId,
): ProviderId[] {
  return ALL_PROVIDER_IDS.filter((id) => isProviderCapabilitySupported(id, capability));
}

export function resolveModelForProvider(
  provider: ProviderId,
  capability: ProviderCapabilityId,
  requestedModel?: string,
): string {
  const entry = PROVIDER_REGISTRY[provider]?.capabilities[capability];
  if (!entry) return '';
  if (requestedModel && entry.models.some((m) => m.id === requestedModel)) {
    return requestedModel;
  }
  return entry.defaultModel;
}

export function countGraphemes(text: string): number {
  if (!text) return 0;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    let count = 0;
    for (const _ of segmenter.segment(text)) {
      count += 1;
    }
    return count;
  }
  return Array.from(text).length;
}
