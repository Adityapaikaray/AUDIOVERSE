import { GoogleGenAI } from '@google/genai';
import { LANGUAGES, type SfxCategory, type SfxSynthesisRecipe } from '../types/studio.ts';
import { getDecryptedApiKeyForUser, hasUserGeminiApiKeyConnection } from '../db/ai-connections.ts';
import { getProviderKey, hasProviderConnection } from '../db/provider-connections.ts';
import { resolveGeminiApiKey } from './credential-selection.ts';

async function getUserGeminiApiKey(userId: number): Promise<string | null> {
  const providerCenterKey = await getProviderKey(userId, 'gemini');
  if (providerCenterKey) return providerCenterKey;
  const legacyKey = await getDecryptedApiKeyForUser(userId);
  if (legacyKey) return legacyKey;
  if (await hasProviderConnection(userId, 'openai') || await hasProviderConnection(userId, 'elevenlabs')) {
    throw new Error('A different provider key is connected. Select a supported provider or connect Gemini for this feature.');
  }
  return null;
}

export async function hasUserGeminiByokKey(userId: number): Promise<boolean> {
  if (await hasProviderConnection(userId, 'gemini')) return true;
  return hasUserGeminiApiKeyConnection(userId);
}

async function getClientForUser(userId?: number): Promise<{ ai: GoogleGenAI; audioAi: GoogleGenAI; isByok: boolean }> {
  const userKey = userId === undefined ? null : await getUserGeminiApiKey(userId);
  const apiKey = await resolveGeminiApiKey(userId, process.env.GEMINI_API_KEY, async () => userKey);
  const isByok = userKey !== null;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  return { ai, audioAi, isByok };
}

export interface TtsGenerationInput {
  mode: 'single' | 'dialogue';
  text: string;
  voice: string;
  language: string;
  stylePrompt: string;
  secondarySpeaker?: string;
  secondaryVoice?: string;
  secondaryStyle?: string;
  useVoiceDesignModel?: boolean;
}

export interface TtsGenerationOutput {
  audioBase64: string;
  durationSec: number;
  modelUsed: string;
  languageUsed: string;
  fallbackNotice?: string;
}

function estimateWavDurationSeconds(base64Wav: string): number {
  try {
    const buf = Buffer.from(base64Wav, 'base64');
    if (buf.length < 44) return 0;
    const byteRate = buf.readUInt32LE(28);
    if (!byteRate) return 0;
    const dataBytes = Math.max(0, buf.length - 44);
    return Math.round((dataBytes / byteRate) * 10) / 10;
  } catch {
    return 0;
  }
}

export async function generateSpeechWithGemini(
  input: TtsGenerationInput,
  userId?: number,
): Promise<TtsGenerationOutput> {
  const { audioAi } = await getClientForUser(userId);

  if (input.mode === 'dialogue') {
    const lines = input.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const primarySpeaker = 'Speaker 1';
    const secondarySpeaker = input.secondarySpeaker?.trim() || 'Speaker 2';

    const blocks = lines.map((line, index) => {
      const colonIdx = line.indexOf(':');
      const hasPrefix = colonIdx > 0 && colonIdx < 24;
      const speakerLabel = hasPrefix
        ? line.slice(0, colonIdx).trim()
        : index % 2 === 0
          ? primarySpeaker
          : secondarySpeaker;
      const isSecond =
        speakerLabel.toLowerCase() === secondarySpeaker.toLowerCase() ||
        (!hasPrefix && index % 2 === 1);
      return {
        type: 'text' as const,
        text: line,
        annotations: [
          {
            type: 'speech_metadata' as const,
            speaker: isSecond ? secondarySpeaker : primarySpeaker,
            style: isSecond
              ? input.secondaryStyle || 'Curious, conversational co-host'
              : input.stylePrompt || 'Articulate, engaging host',
          },
        ],
      };
    });

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: blocks,
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: {
          speakers: [
            { speaker: primarySpeaker, voice: input.voice },
            {
              speaker: secondarySpeaker,
              voice: input.secondaryVoice || 'Puck',
            },
          ],
        },
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Speech model returned no audio output.');
    }

    return {
      audioBase64: audio.data,
      durationSec: estimateWavDurationSeconds(audio.data),
      modelUsed: 'gemini-3.8-flash-tts',
      languageUsed: input.language || 'en-IN',
    };
  }

  const modelUsed = input.useVoiceDesignModel
    ? 'gemini-3.8-flash-tts'
    : 'gemini-3.8-flash-lite-tts';
  const requestedLang = input.language || 'en-IN';
  const langMeta = LANGUAGES.find((l) => l.code === requestedLang);

  const attemptSpeech = async (langCode: string, style: string) => {
    return audioAi.interactions.create({
      model: modelUsed,
      input: [
        {
          type: 'text',
          text: input.text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: langCode,
            voice: input.voice || 'Kore',
          },
        ],
      },
      store: false,
    });
  };

  try {
    const interaction = await attemptSpeech(
      requestedLang,
      input.stylePrompt || `Clear, natural ${langMeta?.label ?? ''} studio voice`,
    );
    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Speech model returned no audio output.');
    }
    return {
      audioBase64: audio.data,
      durationSec: estimateWavDurationSeconds(audio.data),
      modelUsed,
      languageUsed: requestedLang,
    };
  } catch (err: unknown) {
    const fallbackLocale =
      requestedLang === 'sa-IN' ? 'hi-IN' : requestedLang !== 'en-IN' ? 'en-IN' : null;
    if (!fallbackLocale) {
      throw err;
    }

    const fallbackStyle = `Speak with authentic ${langMeta?.label ?? requestedLang} pronunciation and cadence. ${input.stylePrompt || ''}`.trim();
    const interaction = await attemptSpeech(fallbackLocale, fallbackStyle);
    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw err;
    }
    return {
      audioBase64: audio.data,
      durationSec: estimateWavDurationSeconds(audio.data),
      modelUsed,
      languageUsed: fallbackLocale,
      fallbackNotice: `Provider locale ${requestedLang} routed through ${fallbackLocale} phonetic fallback.`,
    };
  }
}

export async function prepareIndianScriptWithGemini(
  params: {
    text: string;
    targetLanguage: string;
    action: 'transliterate' | 'code_switch' | 'draft';
    context?: string;
  },
  userId?: number,
): Promise<{ resultText: string; notes: string }> {
  const { ai } = await getClientForUser(userId);

  const langLabel =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;

  const instructionMap: Record<typeof params.action, string> = {
    transliterate: `Convert any Romanized words in the input into clean native ${langLabel} script while preserving intentional English brand names or technical words for natural Indian TTS pronunciation.`,
    code_switch: `Refine the text into natural ${langLabel}-English code-switched spoken narration with clean punctuation and realistic conversational cadence.`,
    draft: `Write an original, respectful ${langLabel} audio narration script based on the prompt. Avoid claiming generated text as verbatim ancient scripture unless provided.`,
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: instructionMap[params.action],
    input: params.context ? `${params.context}\n\nInput:\n${params.text}` : params.text,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          resultText: { type: 'string', description: 'The prepared script ready for TTS.' },
          notes: { type: 'string', description: 'Brief 1-sentence pronunciation or script note.' },
        },
        required: ['resultText', 'notes'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Script assistant returned an empty response.');
  }
  return JSON.parse(raw) as { resultText: string; notes: string };
}

export async function generateSfxRecipeWithGemini(
  params: {
    prompt: string;
    category: SfxCategory;
    durationSec: number;
  },
  userId?: number,
): Promise<SfxSynthesisRecipe> {
  const { ai } = await getClientForUser(userId);

  const clampedDuration = Math.min(12, Math.max(0.5, params.durationSec));

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction:
      'You are an acoustic sound designer configuring a multi-layer Web Audio API synthesizer. Translate the requested sound effect (including Indian cultural, ambient, temple bell, percussion, monsoon, or street acoustics) into 2 to 5 layered oscillator and filtered-noise synthesis parameters that faithfully approximate its acoustic transients, resonance, frequency sweeps, and decay within the target duration.',
    input: `Design a ${clampedDuration}s "${params.category}" sound effect for: ${params.prompt}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short 2-5 word title for the sound effect.' },
          summary: { type: 'string', description: '1-sentence acoustic synthesis description.' },
          durationSec: { type: 'number', description: 'Total duration in seconds.' },
          reverbMix: { type: 'number', description: 'Wet reverb mix between 0 and 0.65.' },
          layers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['oscillator', 'noise'] },
                waveform: { type: 'string', enum: ['sine', 'triangle', 'sawtooth', 'square'] },
                noiseColor: { type: 'string', enum: ['white', 'pink', 'brown'] },
                startFreq: { type: 'number' },
                endFreq: { type: 'number' },
                filterType: { type: 'string', enum: ['lowpass', 'bandpass', 'highpass'] },
                filterStartFreq: { type: 'number' },
                filterEndFreq: { type: 'number' },
                filterQ: { type: 'number' },
                gain: { type: 'number' },
                attackSec: { type: 'number' },
                decaySec: { type: 'number' },
                startOffsetSec: { type: 'number' },
                durationSec: { type: 'number' },
                lfoRateHz: { type: 'number' },
                lfoDepth: { type: 'number' },
              },
              required: [
                'kind',
                'startFreq',
                'endFreq',
                'filterType',
                'filterStartFreq',
                'filterEndFreq',
                'filterQ',
                'gain',
                'attackSec',
                'decaySec',
                'startOffsetSec',
                'durationSec',
              ],
            },
          },
        },
        required: ['title', 'summary', 'durationSec', 'reverbMix', 'layers'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Sound synthesis planner returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as SfxSynthesisRecipe;
  parsed.durationSec = clampedDuration;
  parsed.reverbMix = Math.min(0.65, Math.max(0, Number(parsed.reverbMix) || 0.15));
  parsed.layers = (parsed.layers || []).slice(0, 6);
  return parsed;
}

export async function transcribeAudioWithGemini(
  params: {
    audioBase64: string;
    mimeType: string;
    includeTimestamps?: boolean;
    languageHint?: string;
  },
  userId?: number,
): Promise<{ transcript: string }> {
  const { audioAi } = await getClientForUser(userId);

  const cleanBase64 = params.audioBase64.includes(',')
    ? params.audioBase64.split(',')[1] ?? ''
    : params.audioBase64;

  const promptParts = [
    'Transcribe the spoken words in this audio accurately in its original script/language.',
  ];
  if (params.languageHint) {
    promptParts.push(`Expected language or region context: ${params.languageHint}.`);
  }
  if (params.includeTimestamps) {
    promptParts.push('Include concise [MM:SS] segment timestamps at natural pauses.');
  }

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: cleanBase64,
        mime_type: params.mimeType || 'audio/wav',
      },
      {
        type: 'text',
        text: promptParts.join(' '),
      },
    ],
    store: false,
  });

  const transcript = interaction.output_text?.trim();
  if (!transcript) {
    throw new Error('Transcription model returned empty text.');
  }

  return { transcript };
}

export async function translateScriptWithGemini(
  params: {
    text: string;
    targetLanguage: string;
    tone?: string;
  },
  userId?: number,
): Promise<{ translatedText: string; adaptationNotes: string }> {
  const { ai } = await getClientForUser(userId);

  const targetMeta =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: `You are an expert Indian multilingual audio localization director. Translate and naturally adapt the user's spoken script into ${targetMeta} so it sounds authentic when read aloud by a native TTS narrator. Keep pacing concise for audio timing.`,
    input: `Tone: ${params.tone || 'Natural studio delivery'}\n\nSource script:\n${params.text}`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          translatedText: {
            type: 'string',
            description: 'Translated and spoken-cadence-adapted script in target script.',
          },
          adaptationNotes: {
            type: 'string',
            description: 'Brief 1-sentence note on cultural localization or pacing.',
          },
        },
        required: ['translatedText', 'adaptationNotes'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Translation model returned an empty response.');
  }
  return JSON.parse(raw) as { translatedText: string; adaptationNotes: string };
}

export async function generateCreativeScriptWithGemini(
  params: {
    format: 'podcast' | 'audiobook' | 'youtube' | 'reels';
    topic: string;
    language: string;
    tone: string;
    durationSec?: number;
    hostOne?: string;
    hostTwo?: string;
  },
  userId?: number,
): Promise<{ title: string; script: string; deliveryNotes: string }> {
  const { ai } = await getClientForUser(userId);

  const langLabel =
    LANGUAGES.find((l) => l.code === params.language)?.label ?? params.language;

  const formatGuideMap: Record<typeof params.format, string> = {
    podcast: `Write a lively, natural 2-speaker podcast dialogue in ${langLabel} between "${params.hostOne || 'Ananya'}" and "${params.hostTwo || 'Aarav'}". Prefix every line strictly with "<Speaker>: " and use subtle expressive cues like <breath>, |yeah|, or |mhm| sparingly where natural.`,
    audiobook: `Write a vivid, literary audiobook narration excerpt in ${langLabel} with evocative imagery, clear punctuation, and dramatic pauses suited for unhurried studio reading.`,
    youtube: `Write a high-retention YouTube video narration script in ${langLabel} with a crisp 5-second opening hook, structured main explainer, and natural call-to-action.`,
    reels: `Write a punchy, high-energy ${params.durationSec ?? 30}-second vertical Reels/Shorts voiceover script in ${langLabel} designed to capture attention in the first 2 seconds.`,
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: `${formatGuideMap[params.format]} Desired tone: ${params.tone}.`,
    input: `Topic / Premise:\n${params.topic}`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short 3-7 word working title.' },
          script: { type: 'string', description: 'Complete ready-to-narrate script.' },
          deliveryNotes: { type: 'string', description: 'Recommended voice pacing and tone cue.' },
        },
        required: ['title', 'script', 'deliveryNotes'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Creative script assistant returned an empty response.');
  }
  return JSON.parse(raw) as { title: string; script: string; deliveryNotes: string };
}

export async function generateSpeechWithOpenAi(
  apiKey: string,
  input: { text: string; voice?: string },
): Promise<{ audioBase64: string; durationSec: number; modelUsed: string }> {
  const allowedVoices = new Set(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']);
  const chosenVoice = allowedVoices.has(input.voice?.toLowerCase() || '')
    ? input.voice!.toLowerCase()
    : 'alloy';

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      input: input.text,
      voice: chosenVoice,
      response_format: 'wav',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`OpenAI speech generation failed (${response.status}): ${errorText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return {
    audioBase64: base64,
    durationSec: estimateWavDurationSeconds(base64) || Math.max(1, Math.round(input.text.length / 15)),
    modelUsed: 'openai/gpt-4o-mini-tts',
  };
}

export async function generateSpeechWithElevenLabs(
  apiKey: string,
  input: { text: string; voiceId?: string },
): Promise<{ audioBase64: string; durationSec: number; modelUsed: string }> {
  const voiceId = input.voiceId || '21m00Tcm4TlvDq8ikWAM'; // Rachel default
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: input.text,
        model_id: 'eleven_multilingual_v2',
      }),
    },
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`ElevenLabs speech generation failed (${response.status}): ${errorText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return {
    audioBase64: base64,
    durationSec: Math.max(1, Math.round(input.text.length / 15)),
    modelUsed: 'elevenlabs/multilingual_v2',
  };
}

export async function transcribeAudioWithOpenAi(
  apiKey: string,
  audioBase64: string,
  mimeType = 'audio/wav',
): Promise<{ transcript: string }> {
  const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
  const audioBuffer = Buffer.from(cleanBase64, 'base64');
  const ext = mimeType.includes('mp3') || mimeType.includes('mpeg') ? 'mp3' : 'wav';

  const formData = new FormData();
  formData.append('file', new Blob([audioBuffer], { type: mimeType }), `audio.${ext}`);
  formData.append('model', 'whisper-1');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`OpenAI transcription failed (${response.status}): ${errorText}`);
  }

  const data = (await response.json()) as { text?: string };
  return { transcript: data.text || '' };
}
