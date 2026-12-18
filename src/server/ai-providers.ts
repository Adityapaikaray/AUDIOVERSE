import { GoogleGenAI } from '@google/genai';
import { LANGUAGES, type SfxCategory, type SfxSynthesisRecipe } from '../types/studio.ts';

export class ProviderUpstreamError extends Error {
  constructor(
    readonly provider: 'gemini' | 'openai' | 'elevenlabs',
    readonly httpStatus: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderUpstreamError';
  }
}

export interface TokenUsageMetrics {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

function createGeminiClients(apiKey: string): { ai: GoogleGenAI; audioAi: GoogleGenAI } {
  if (!apiKey || !apiKey.trim()) {
    throw new ProviderUpstreamError('gemini', 401, 'MISSING_API_KEY', 'Customer Gemini API key is required.');
  }

  const ai = new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const audioAi = new GoogleGenAI({
    apiKey: apiKey.trim(),
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  return { ai, audioAi };
}

function extractGeminiUsage(interaction: unknown): TokenUsageMetrics {
  if (!interaction || typeof interaction !== 'object') return {};
  const obj = interaction as Record<string, unknown>;
  const usage = (obj.usage || obj.usage_metadata) as Record<string, unknown> | undefined;
  if (!usage || typeof usage !== 'object') return {};
  const inputTokens = Number(usage.total_input_tokens ?? usage.input_tokens ?? usage.prompt_token_count ?? 0) || 0;
  const outputTokens = Number(usage.total_output_tokens ?? usage.output_tokens ?? usage.candidates_token_count ?? 0) || 0;
  const totalTokens = Number(usage.total_tokens ?? usage.total_token_count ?? (inputTokens + outputTokens)) || 0;
  return {
    inputTokens: inputTokens || undefined,
    outputTokens: outputTokens || undefined,
    totalTokens: totalTokens || undefined,
  };
}

export function redactProviderSecrets(text: string): string {
  return text
    .replace(/\bAIza[A-Za-z0-9_-]{8,}\b/g, '[redacted-key]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[redacted-key]')
    .replace(/\bsk_[A-Za-z0-9_-]{8,}\b/g, '[redacted-key]')
    .replace(/\bBearer\s+[A-Za-z0-9._-]{8,}/gi, 'Bearer [redacted]')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1[redacted]');
}

function classifyUpstreamHttpError(
  provider: 'gemini' | 'openai' | 'elevenlabs',
  err: unknown,
): ProviderUpstreamError {
  if (err instanceof ProviderUpstreamError) return err;
  const raw = redactProviderSecrets(err instanceof Error ? err.message : String(err));
  const statusMatch = raw.match(/\b(401|403|404|429|400|500|502|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 502;
  const code =
    status === 401 || status === 403
      ? 'PROVIDER_AUTH_FAILED'
      : status === 429
        ? 'PROVIDER_RATE_LIMITED'
        : 'PROVIDER_UPSTREAM_ERROR';
  const safeMsg =
    status === 401 || status === 403
      ? `${provider} rejected the API key. Re-validate or replace your key in AI Connections.`
      : status === 429
        ? `${provider} rate limit or quota exceeded for your API key.`
        : `${provider} upstream request failed: ${raw.slice(0, 220)}`;
  return new ProviderUpstreamError(provider, status, code, safeMsg);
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
  model?: string;
}

export interface TtsGenerationOutput {
  audioBase64: string;
  durationSec: number;
  modelUsed: string;
  languageUsed: string;
  mimeType: string;
  fallbackNotice?: string;
  usage?: TokenUsageMetrics;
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
  apiKey: string,
  input: TtsGenerationInput,
): Promise<TtsGenerationOutput> {
  const { audioAi } = createGeminiClients(apiKey);

  try {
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

      const dialogueModel = input.model || 'gemini-3.8-flash-tts';
      const interaction = await audioAi.interactions.create({
        model: dialogueModel,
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
        modelUsed: dialogueModel,
        languageUsed: input.language || 'en-IN',
        mimeType: 'audio/wav',
        usage: extractGeminiUsage(interaction),
      };
    }

    const modelUsed =
      input.model ||
      (input.useVoiceDesignModel ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts');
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
        mimeType: 'audio/wav',
        usage: extractGeminiUsage(interaction),
      };
    } catch (err: unknown) {
      const classified = classifyUpstreamHttpError('gemini', err);
      if (classified.httpStatus === 401 || classified.httpStatus === 403 || classified.httpStatus === 429) {
        throw classified;
      }

      const fallbackLocale =
        requestedLang === 'sa-IN' ? 'hi-IN' : requestedLang !== 'en-IN' ? 'en-IN' : null;
      if (!fallbackLocale) {
        throw classified;
      }

      const fallbackStyle =
        `Speak with authentic ${langMeta?.label ?? requestedLang} pronunciation and cadence. ${input.stylePrompt || ''}`.trim();
      const interaction = await attemptSpeech(fallbackLocale, fallbackStyle);
      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw classified;
      }
      return {
        audioBase64: audio.data,
        durationSec: estimateWavDurationSeconds(audio.data),
        modelUsed,
        languageUsed: fallbackLocale,
        mimeType: 'audio/wav',
        fallbackNotice: `Provider locale ${requestedLang} routed through ${fallbackLocale} phonetic fallback.`,
        usage: extractGeminiUsage(interaction),
      };
    }
  } catch (err: unknown) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

export async function prepareIndianScriptWithGemini(
  apiKey: string,
  params: {
    text: string;
    targetLanguage: string;
    action: 'transliterate' | 'code_switch' | 'draft';
    context?: string;
    model?: string;
  },
): Promise<{ resultText: string; notes: string; modelUsed: string; usage?: TokenUsageMetrics }> {
  const { ai } = createGeminiClients(apiKey);
  const modelUsed = params.model || 'gemini-4-hydrogen';
  const langLabel =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;

  const instructionMap: Record<typeof params.action, string> = {
    transliterate: `Convert any Romanized words in the input into clean native ${langLabel} script while preserving intentional English brand names or technical words for natural Indian TTS pronunciation.`,
    code_switch: `Refine the text into natural ${langLabel}-English code-switched spoken narration with clean punctuation and realistic conversational cadence.`,
    draft: `Write an original, respectful ${langLabel} audio narration script based on the prompt. Avoid claiming generated text as verbatim ancient scripture unless provided.`,
  };

  try {
    const interaction = await ai.interactions.create({
      model: modelUsed,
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
    const parsed = JSON.parse(raw) as { resultText: string; notes: string };
    return { ...parsed, modelUsed, usage: extractGeminiUsage(interaction) };
  } catch (err) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

export async function generateSfxRecipeWithGemini(
  apiKey: string,
  params: {
    prompt: string;
    category: SfxCategory;
    durationSec: number;
    model?: string;
  },
): Promise<{ recipe: SfxSynthesisRecipe; modelUsed: string; usage?: TokenUsageMetrics }> {
  const { ai } = createGeminiClients(apiKey);
  const modelUsed = params.model || 'gemini-4-hydrogen';
  const clampedDuration = Math.min(12, Math.max(0.5, params.durationSec));

  try {
    const interaction = await ai.interactions.create({
      model: modelUsed,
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
    return { recipe: parsed, modelUsed, usage: extractGeminiUsage(interaction) };
  } catch (err) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

export async function transcribeAudioWithGemini(
  apiKey: string,
  params: {
    audioBase64: string;
    mimeType: string;
    includeTimestamps?: boolean;
    languageHint?: string;
    model?: string;
  },
): Promise<{ transcript: string; modelUsed: string; usage?: TokenUsageMetrics }> {
  const { audioAi } = createGeminiClients(apiKey);
  const modelUsed = params.model || 'gemini-3.5-transcribe';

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

  try {
    const interaction = await audioAi.interactions.create({
      model: modelUsed,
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

    return { transcript, modelUsed, usage: extractGeminiUsage(interaction) };
  } catch (err) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

export async function translateScriptWithGemini(
  apiKey: string,
  params: {
    text: string;
    targetLanguage: string;
    tone?: string;
    model?: string;
  },
): Promise<{
  translatedText: string;
  adaptationNotes: string;
  modelUsed: string;
  usage?: TokenUsageMetrics;
}> {
  const { ai } = createGeminiClients(apiKey);
  const modelUsed = params.model || 'gemini-4-hydrogen';
  const targetMeta =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;

  try {
    const interaction = await ai.interactions.create({
      model: modelUsed,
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
    const parsed = JSON.parse(raw) as { translatedText: string; adaptationNotes: string };
    return { ...parsed, modelUsed, usage: extractGeminiUsage(interaction) };
  } catch (err) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

export async function generateCreativeScriptWithGemini(
  apiKey: string,
  params: {
    format: 'podcast' | 'audiobook' | 'youtube' | 'reels';
    topic: string;
    language: string;
    tone: string;
    durationSec?: number;
    hostOne?: string;
    hostTwo?: string;
    model?: string;
  },
): Promise<{
  title: string;
  script: string;
  deliveryNotes: string;
  modelUsed: string;
  usage?: TokenUsageMetrics;
}> {
  const { ai } = createGeminiClients(apiKey);
  const modelUsed = params.model || 'gemini-4-hydrogen';
  const langLabel =
    LANGUAGES.find((l) => l.code === params.language)?.label ?? params.language;

  const formatGuideMap: Record<typeof params.format, string> = {
    podcast: `Write a lively, natural 2-speaker podcast dialogue in ${langLabel} between "${params.hostOne || 'Ananya'}" and "${params.hostTwo || 'Aarav'}". Prefix every line strictly with "<Speaker>: " and use subtle expressive cues like <breath>, |yeah|, or |mhm| sparingly where natural.`,
    audiobook: `Write a vivid, literary audiobook narration excerpt in ${langLabel} with evocative imagery, clear punctuation, and dramatic pauses suited for unhurried studio reading.`,
    youtube: `Write a high-retention YouTube video narration script in ${langLabel} with a crisp 5-second opening hook, structured main explainer, and natural call-to-action.`,
    reels: `Write a punchy, high-energy ${params.durationSec ?? 30}-second vertical Reels/Shorts voiceover script in ${langLabel} designed to capture attention in the first 2 seconds.`,
  };

  try {
    const interaction = await ai.interactions.create({
      model: modelUsed,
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
    const parsed = JSON.parse(raw) as { title: string; script: string; deliveryNotes: string };
    return { ...parsed, modelUsed, usage: extractGeminiUsage(interaction) };
  } catch (err) {
    throw classifyUpstreamHttpError('gemini', err);
  }
}

/* ==================== OPENAI PROVIDER IMPLEMENTATIONS ==================== */

async function openAiChatJson<T>(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
): Promise<{ data: T; usage?: TokenUsageMetrics }> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    const errorText = redactProviderSecrets(await response.text().catch(() => ''));
    const code =
      response.status === 401 || response.status === 403
        ? 'PROVIDER_AUTH_FAILED'
        : response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_UPSTREAM_ERROR';
    throw new ProviderUpstreamError(
      'openai',
      response.status,
      code,
      `OpenAI request failed (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new ProviderUpstreamError('openai', 502, 'PROVIDER_EMPTY_RESPONSE', 'OpenAI returned an empty response.');
  }
  return {
    data: JSON.parse(content) as T,
    usage: payload.usage
      ? {
          inputTokens: payload.usage.prompt_tokens,
          outputTokens: payload.usage.completion_tokens,
          totalTokens: payload.usage.total_tokens,
        }
      : undefined,
  };
}

export async function generateSpeechWithOpenAi(
  apiKey: string,
  input: { text: string; voice?: string; model?: string; stylePrompt?: string },
): Promise<{
  audioBase64: string;
  durationSec: number;
  modelUsed: string;
  mimeType: string;
}> {
  const allowedVoices = new Set(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer', 'coral', 'sage', 'ash']);
  const chosenVoice = allowedVoices.has(input.voice?.toLowerCase() || '')
    ? input.voice!.toLowerCase()
    : 'alloy';
  const model = input.model || 'gpt-4o-mini-tts';

  const body: Record<string, unknown> = {
    model,
    input: input.text,
    voice: chosenVoice,
    response_format: 'wav',
  };
  if (model === 'gpt-4o-mini-tts' && input.stylePrompt?.trim()) {
    body.instructions = input.stylePrompt.trim().slice(0, 400);
  }

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    const errorText = redactProviderSecrets(await response.text().catch(() => ''));
    const code =
      response.status === 401 || response.status === 403
        ? 'PROVIDER_AUTH_FAILED'
        : response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_UPSTREAM_ERROR';
    throw new ProviderUpstreamError(
      'openai',
      response.status,
      code,
      `OpenAI speech generation failed (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return {
    audioBase64: base64,
    durationSec: estimateWavDurationSeconds(base64) || Math.max(1, Math.round(input.text.length / 15)),
    modelUsed: model,
    mimeType: 'audio/wav',
  };
}

export async function prepareIndianScriptWithOpenAi(
  apiKey: string,
  params: {
    text: string;
    targetLanguage: string;
    action: 'transliterate' | 'code_switch' | 'draft';
    context?: string;
    model?: string;
  },
): Promise<{ resultText: string; notes: string; modelUsed: string; usage?: TokenUsageMetrics }> {
  const model = params.model || 'gpt-4o-mini';
  const langLabel =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;
  const instructionMap: Record<typeof params.action, string> = {
    transliterate: `Convert any Romanized words into clean native ${langLabel} script while preserving intentional English brand names or technical terms.`,
    code_switch: `Refine into natural ${langLabel}-English code-switched spoken narration with crisp punctuation.`,
    draft: `Write an original ${langLabel} audio narration script matching the user prompt.`,
  };

  const { data, usage } = await openAiChatJson<{ resultText: string; notes: string }>(
    apiKey,
    model,
    `${instructionMap[params.action]} Respond strictly as JSON with keys "resultText" and "notes".`,
    params.context ? `${params.context}\n\nInput:\n${params.text}` : params.text,
  );
  return { ...data, modelUsed: model, usage };
}

export async function generateSfxRecipeWithOpenAi(
  apiKey: string,
  params: {
    prompt: string;
    category: SfxCategory;
    durationSec: number;
    model?: string;
  },
): Promise<{ recipe: SfxSynthesisRecipe; modelUsed: string; usage?: TokenUsageMetrics }> {
  const model = params.model || 'gpt-4o-mini';
  const clampedDuration = Math.min(12, Math.max(0.5, params.durationSec));
  const system =
    'You are an acoustic sound designer generating Web Audio API multi-layer synthesizer JSON. Output JSON with keys: "title", "summary", "durationSec", "reverbMix" (0..0.65), and "layers" (2-5 items with kind "oscillator"|"noise", waveform "sine"|"triangle"|"sawtooth"|"square", noiseColor "white"|"pink"|"brown", startFreq, endFreq, filterType "lowpass"|"bandpass"|"highpass", filterStartFreq, filterEndFreq, filterQ, gain, attackSec, decaySec, startOffsetSec, durationSec).';

  const { data, usage } = await openAiChatJson<SfxSynthesisRecipe>(
    apiKey,
    model,
    system,
    `Design a ${clampedDuration}s "${params.category}" sound effect for: ${params.prompt}`,
  );
  data.durationSec = clampedDuration;
  data.reverbMix = Math.min(0.65, Math.max(0, Number(data.reverbMix) || 0.15));
  data.layers = (data.layers || []).slice(0, 6);
  return { recipe: data, modelUsed: model, usage };
}

export async function translateScriptWithOpenAi(
  apiKey: string,
  params: {
    text: string;
    targetLanguage: string;
    tone?: string;
    model?: string;
  },
): Promise<{
  translatedText: string;
  adaptationNotes: string;
  modelUsed: string;
  usage?: TokenUsageMetrics;
}> {
  const model = params.model || 'gpt-4o-mini';
  const targetMeta =
    LANGUAGES.find((l) => l.code === params.targetLanguage)?.label ?? params.targetLanguage;
  const { data, usage } = await openAiChatJson<{ translatedText: string; adaptationNotes: string }>(
    apiKey,
    model,
    `You are a multilingual audio localization director. Translate and adapt the spoken script into ${targetMeta}. Respond strictly as JSON with keys "translatedText" and "adaptationNotes".`,
    `Tone: ${params.tone || 'Natural studio delivery'}\n\nSource script:\n${params.text}`,
  );
  return { ...data, modelUsed: model, usage };
}

export async function generateCreativeScriptWithOpenAi(
  apiKey: string,
  params: {
    format: 'podcast' | 'audiobook' | 'youtube' | 'reels';
    topic: string;
    language: string;
    tone: string;
    durationSec?: number;
    hostOne?: string;
    hostTwo?: string;
    model?: string;
  },
): Promise<{
  title: string;
  script: string;
  deliveryNotes: string;
  modelUsed: string;
  usage?: TokenUsageMetrics;
}> {
  const model = params.model || 'gpt-4o-mini';
  const langLabel =
    LANGUAGES.find((l) => l.code === params.language)?.label ?? params.language;
  const formatGuideMap: Record<typeof params.format, string> = {
    podcast: `Write a lively 2-speaker podcast dialogue in ${langLabel} between "${params.hostOne || 'Ananya'}" and "${params.hostTwo || 'Aarav'}". Prefix each line with "<Speaker>: ".`,
    audiobook: `Write an evocative audiobook narration excerpt in ${langLabel}.`,
    youtube: `Write a structured high-retention YouTube voiceover narration script in ${langLabel}.`,
    reels: `Write a punchy ${params.durationSec ?? 30}-second short-form voiceover script in ${langLabel}.`,
  };
  const { data, usage } = await openAiChatJson<{
    title: string;
    script: string;
    deliveryNotes: string;
  }>(
    apiKey,
    model,
    `${formatGuideMap[params.format]} Desired tone: ${params.tone}. Respond strictly as JSON with keys "title", "script", and "deliveryNotes".`,
    `Topic / Premise:\n${params.topic}`,
  );
  return { ...data, modelUsed: model, usage };
}

export async function transcribeAudioWithOpenAi(
  apiKey: string,
  params: {
    audioBase64: string;
    mimeType?: string;
    model?: string;
  },
): Promise<{ transcript: string; modelUsed: string; usage?: TokenUsageMetrics }> {
  const mimeType = params.mimeType || 'audio/wav';
  const model = params.model || 'whisper-1';
  const cleanBase64 = params.audioBase64.includes(',')
    ? params.audioBase64.split(',')[1] ?? ''
    : params.audioBase64;
  const audioBuffer = Buffer.from(cleanBase64, 'base64');
  const normalizedMime = mimeType.toLowerCase();
  const ext =
    normalizedMime.includes('webm')
      ? 'webm'
      : normalizedMime.includes('ogg')
        ? 'ogg'
        : normalizedMime.includes('mp4') || normalizedMime.includes('m4a')
          ? 'm4a'
          : normalizedMime.includes('flac')
            ? 'flac'
            : normalizedMime.includes('aac')
              ? 'aac'
              : normalizedMime.includes('mp3') || normalizedMime.includes('mpeg')
                ? 'mp3'
                : 'wav';

  const formData = new FormData();
  formData.append('file', new Blob([audioBuffer], { type: mimeType }), `audio.${ext}`);
  formData.append('model', model);

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: formData,
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    const errorText = redactProviderSecrets(await response.text().catch(() => ''));
    const code =
      response.status === 401 || response.status === 403
        ? 'PROVIDER_AUTH_FAILED'
        : response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_UPSTREAM_ERROR';
    throw new ProviderUpstreamError(
      'openai',
      response.status,
      code,
      `OpenAI transcription failed (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const data = (await response.json()) as { text?: string };
  const transcript = typeof data.text === 'string' ? data.text.trim() : '';
  if (!transcript) {
    throw new ProviderUpstreamError(
      'openai',
      502,
      'EMPTY_TRANSCRIPT',
      'OpenAI Whisper did not return any speech transcript for this audio.',
    );
  }
  return { transcript, modelUsed: model };
}

/* ==================== ELEVENLABS PROVIDER IMPLEMENTATIONS ==================== */

export async function generateSpeechWithElevenLabs(
  apiKey: string,
  input: { text: string; voiceId?: string; model?: string },
): Promise<{ audioBase64: string; durationSec: number; modelUsed: string; mimeType: string }> {
  const voiceId = input.voiceId || '21m00Tcm4TlvDq8ikWAM';
  const modelId = input.model || 'eleven_multilingual_v2';
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey.trim(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: input.text,
        model_id: modelId,
      }),
      signal: AbortSignal.timeout(60_000),
    },
  );

  if (!response.ok) {
    const errorText = redactProviderSecrets(await response.text().catch(() => ''));
    const code =
      response.status === 401 || response.status === 403
        ? 'PROVIDER_AUTH_FAILED'
        : response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_UPSTREAM_ERROR';
    throw new ProviderUpstreamError(
      'elevenlabs',
      response.status,
      code,
      `ElevenLabs speech generation failed (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return {
    audioBase64: base64,
    durationSec: Math.max(1, Math.round(input.text.length / 15)),
    modelUsed: modelId,
    mimeType: 'audio/mpeg',
  };
}
