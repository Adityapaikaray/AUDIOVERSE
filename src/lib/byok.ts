import type {
  ProviderCapabilityId,
  ProviderConnectionSummary,
  ProviderDefinition,
  ProviderId,
  ProviderPreferences,
} from '../types/studio';

export const CLIENT_PROVIDERS: Record<ProviderId, ProviderDefinition> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    description: 'Native Indian multilingual TTS, dual-speaker dialogue, transcription, translation & script tools.',
    keyHint: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    capabilities: {
      tts: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-lite-tts',
        models: [
          { id: 'gemini-3.8-flash-lite-tts', label: 'Gemini Flash-Lite TTS', notes: 'Fast low-latency multilingual TTS' },
          { id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Expressive studio voice nuance' },
        ],
        note: 'Full native support for 13+ Indian & global languages.',
      },
      dialogue: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-tts',
        models: [{ id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Dual-speaker podcast & screenplay' }],
        note: 'Alternating multi-speaker dialogue synthesis.',
      },
      voice_design: {
        status: 'supported',
        defaultModel: 'gemini-3.8-flash-tts',
        models: [{ id: 'gemini-3.8-flash-tts', label: 'Gemini Flash TTS', notes: 'Style-steered bespoke vocal persona' }],
        note: 'Supports custom voice design prompts.',
      },
      sfx: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [{ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Multi-layer Web Audio acoustic recipe' }],
        note: 'Generates Web Audio synthesis parameters.',
      },
      transcription: {
        status: 'supported',
        defaultModel: 'gemini-3.5-transcribe',
        models: [{ id: 'gemini-3.5-transcribe', label: 'Gemini 3.5 Transcribe', notes: 'Native script & timestamped STT' }],
        note: 'Transcribes uploaded audio in original script.',
      },
      translation: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [{ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Spoken-cadence localization' }],
        note: 'Adapts spoken narration scripts into target scripts.',
      },
      creative_script: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [{ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Podcast, audiobook, YouTube & Reels' }],
        note: 'Structured single & multi-host script generation.',
      },
      script_prepare: {
        status: 'supported',
        defaultModel: 'gemini-4-hydrogen',
        models: [{ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', notes: 'Transliteration & code-switching' }],
        note: 'Romanized-to-native Indian script assistant.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use the built-in Browser Audio DSP Voice Changer.',
      },
      voice_cloning: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not available on standard Gemini API keys.',
      },
      music: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use the built-in Procedural Raga & Acoustic Stems synthesizer.',
      },
    },
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    description: 'GPT-4o Mini TTS, Whisper transcription, SFX synthesis planning, localization & script drafts.',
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
        note: 'Single-speaker WAV speech synthesis.',
      },
      dialogue: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Dual-speaker screenplay dialogue requires Gemini.',
      },
      voice_design: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Preset OpenAI voices only.',
      },
      sfx: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [{ id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Multi-layer Web Audio acoustic recipe' }],
        note: 'Generates Web Audio synthesis parameters.',
      },
      transcription: {
        status: 'supported',
        defaultModel: 'whisper-1',
        models: [{ id: 'whisper-1', label: 'Whisper-1', notes: 'Multilingual speech recognition' }],
        note: 'Transcribes WAV and MP3 audio via Whisper.',
      },
      translation: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [{ id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Structured spoken localization' }],
        note: 'Translates scripts into target narration scripts.',
      },
      creative_script: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [{ id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Podcast & narration drafting' }],
        note: 'Generates structured audio scripts.',
      },
      script_prepare: {
        status: 'supported',
        defaultModel: 'gpt-4o-mini',
        models: [{ id: 'gpt-4o-mini', label: 'GPT-4o Mini', notes: 'Transliteration & script prep' }],
        note: 'Prepares code-switched narration text.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use the built-in Browser Audio DSP Voice Changer.',
      },
      voice_cloning: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Not supported on public OpenAI API keys.',
      },
      music: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use the built-in Procedural Raga & Acoustic Stems synthesizer.',
      },
    },
  },
  elevenlabs: {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    shortName: 'ElevenLabs',
    description: 'Studio-grade Eleven Multilingual v2 & Flash v2.5 speech synthesis using your own ElevenLabs key.',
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
        note: 'Requires text_to_speech permission on your ElevenLabs key.',
      },
      dialogue: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Multi-speaker dialogue routing requires Gemini.',
      },
      voice_design: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use Gemini for style-prompted custom personas.',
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
        note: 'Transcription requires Gemini or OpenAI.',
      },
      translation: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Translation requires Gemini or OpenAI.',
      },
      creative_script: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Script writing requires Gemini or OpenAI.',
      },
      script_prepare: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Script prep requires Gemini or OpenAI.',
      },
      speech_to_speech: {
        status: 'unsupported',
        defaultModel: '',
        models: [],
        note: 'Use the built-in Browser Audio DSP Voice Changer.',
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
        note: 'Use the built-in Procedural Raga & Acoustic Stems synthesizer.',
      },
    },
  },
};

export const CAPABILITY_LABELS: Record<ProviderCapabilityId, string> = {
  tts: 'Text to Speech',
  dialogue: 'Multi-Speaker Dialogue',
  voice_design: 'Voice Design',
  sfx: 'Sound Effects (SFX)',
  transcription: 'Audio Transcription',
  translation: 'Translation & Dubbing',
  creative_script: 'Creative Scriptwriter',
  script_prepare: 'Script Assistant',
  speech_to_speech: 'Speech-to-Speech (DSP)',
  voice_cloning: 'Voice Cloning',
  music: 'Acoustic Music (Local)',
};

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

export function getCompatibleProviders(capability: ProviderCapabilityId): ProviderId[] {
  return (['gemini', 'openai', 'elevenlabs'] as ProviderId[]).filter(
    (id) => CLIENT_PROVIDERS[id].capabilities[capability]?.status === 'supported',
  );
}

export function resolveClientAutoProvider(
  capability: ProviderCapabilityId,
  connections: ProviderConnectionSummary[],
  preferences?: ProviderPreferences,
): {
  provider: ProviderId | null;
  status: 'ready' | 'attention' | 'missing';
} {
  const compatible = getCompatibleProviders(capability);
  const connMap = new Map(connections.map((c) => [c.provider, c]));

  const order: ProviderId[] = [];
  const featPref = preferences?.featurePreferences?.[capability];
  if (featPref && compatible.includes(featPref)) order.push(featPref);
  if (preferences?.defaultProvider && compatible.includes(preferences.defaultProvider) && !order.includes(preferences.defaultProvider)) {
    order.push(preferences.defaultProvider);
  }
  const priority = preferences?.providerPriority?.length ? preferences.providerPriority : (['gemini', 'openai', 'elevenlabs'] as ProviderId[]);
  for (const id of priority) {
    if (compatible.includes(id) && !order.includes(id)) order.push(id);
  }

  let attentionCandidate: ProviderId | null = null;
  for (const id of order) {
    const conn = connMap.get(id);
    if (!conn) continue;
    if (conn.connectionStatus === 'connected') {
      return { provider: id, status: 'ready' };
    }
    if (!attentionCandidate) {
      attentionCandidate = id;
    }
  }

  if (attentionCandidate) {
    return { provider: attentionCandidate, status: 'attention' };
  }
  return { provider: null, status: 'missing' };
}
