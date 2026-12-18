import type { SfxSynthesisRecipe } from '../types/studio';

let sharedAudioCtx: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',')[1] ?? '' : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export async function decodeBase64Audio(base64Wav: string): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  const bytes = base64ToUint8Array(base64Wav);
  const copy = new Uint8Array(bytes).buffer;
  return ctx.decodeAudioData(copy);
}

export async function decodeFileToAudioBuffer(file: File): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  const arrayBuf = await file.arrayBuffer();
  return ctx.decodeAudioData(arrayBuf);
}

export function encodeAudioBufferToWavBytes(buffer: AudioBuffer): Uint8Array {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const totalSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(arrayBuffer);
}

export function audioBufferToWavBase64(buffer: AudioBuffer): string {
  return uint8ArrayToBase64(encodeAudioBufferToWavBytes(buffer));
}

export function downloadBase64Wav(base64Wav: string, filename: string): void {
  const bytes = base64ToUint8Array(base64Wav);
  const isMp3 = bytes.length >= 3 && (
    (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  );
  const extension = isMp3 ? 'mp3' : 'wav';
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: isMp3 ? 'audio/mpeg' : 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const baseName = filename.replace(/\.(?:wav|mp3)$/i, '');
  a.download = `${baseName}.${extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function extractWaveformPeaks(buffer: AudioBuffer, barCount = 120): number[] {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / barCount));
  const peaks: number[] = [];

  let maxPeak = 0.001;
  for (let i = 0; i < barCount; i++) {
    const start = i * step;
    const end = Math.min(data.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(data[j]);
      if (abs > peak) peak = abs;
    }
    if (peak > maxPeak) maxPeak = peak;
    peaks.push(peak);
  }

  return peaks.map((p) => Math.max(0.06, Math.min(1, p / maxPeak)));
}

function createNoiseBuffer(
  ctx: BaseAudioContext,
  color: 'white' | 'pink' | 'brown',
  durationSec: number,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const output = buffer.getChannelData(0);

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let lastOut = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (color === 'white') {
      output[i] = white * 0.6;
    } else if (color === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    } else {
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 2.8;
    }
  }
  return buffer;
}

function createImpulseResponse(ctx: BaseAudioContext, durationSec = 1.4, decay = 2.4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function normalizeAudioBuffer(buffer: AudioBuffer): AudioBuffer {
  let maxAbs = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > maxAbs) maxAbs = v;
    }
  }
  if (maxAbs > 0.001) {
    const scale = Math.min(2.2, 0.9 / maxAbs);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] *= scale;
      }
    }
  }
  return buffer;
}

export async function renderSfxRecipeToWav(recipe: SfxSynthesisRecipe): Promise<{
  audioBase64: string;
  durationSec: number;
  buffer: AudioBuffer;
}> {
  const sampleRate = 44100;
  const totalDuration = Math.max(0.5, Math.min(12, recipe.durationSec || 3));
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * totalDuration), sampleRate);

  const masterDry = offline.createGain();
  masterDry.gain.value = 1 - Math.min(0.65, recipe.reverbMix || 0) * 0.4;
  masterDry.connect(offline.destination);

  const reverbGain = offline.createGain();
  reverbGain.gain.value = Math.min(0.65, recipe.reverbMix || 0.15);
  const convolver = offline.createConvolver();
  convolver.buffer = createImpulseResponse(offline, 1.3, 2.2);
  convolver.connect(reverbGain);
  reverbGain.connect(offline.destination);

  for (const layer of recipe.layers) {
    const startOffset = Math.max(0, Math.min(totalDuration - 0.1, layer.startOffsetSec || 0));
    const layerDur = Math.max(0.08, Math.min(totalDuration - startOffset, layer.durationSec || totalDuration));
    const endTime = startOffset + layerDur;

    const filter = offline.createBiquadFilter();
    filter.type = layer.filterType || 'lowpass';
    filter.Q.value = Math.max(0.2, Math.min(18, layer.filterQ || 1));
    const fStart = Math.max(30, Math.min(18000, layer.filterStartFreq || 1200));
    const fEnd = Math.max(30, Math.min(18000, layer.filterEndFreq || fStart));
    filter.frequency.setValueAtTime(fStart, startOffset);
    filter.frequency.exponentialRampToValueAtTime(fEnd, endTime);

    const env = offline.createGain();
    const peakGain = Math.max(0.02, Math.min(0.9, layer.gain || 0.4));
    const attack = Math.max(0.005, Math.min(layerDur * 0.6, layer.attackSec || 0.03));
    const decay = Math.max(0.02, Math.min(layerDur, layer.decaySec || layerDur * 0.7));

    env.gain.setValueAtTime(0.0001, startOffset);
    env.gain.linearRampToValueAtTime(peakGain, startOffset + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, Math.max(startOffset + attack + 0.01, startOffset + decay));

    filter.connect(env);
    env.connect(masterDry);
    env.connect(convolver);

    if (layer.kind === 'noise') {
      const noiseSource = offline.createBufferSource();
      noiseSource.buffer = createNoiseBuffer(offline, layer.noiseColor || 'pink', layerDur + 0.1);
      noiseSource.connect(filter);
      noiseSource.start(startOffset);
      noiseSource.stop(endTime);
    } else {
      const osc = offline.createOscillator();
      osc.type = layer.waveform || 'sine';
      const sFreq = Math.max(20, Math.min(12000, layer.startFreq || 220));
      const eFreq = Math.max(20, Math.min(12000, layer.endFreq || sFreq));
      osc.frequency.setValueAtTime(sFreq, startOffset);
      osc.frequency.exponentialRampToValueAtTime(eFreq, endTime);

      if (layer.lfoRateHz && layer.lfoRateHz > 0 && layer.lfoDepth) {
        const lfo = offline.createOscillator();
        const lfoGain = offline.createGain();
        lfo.frequency.value = Math.min(40, layer.lfoRateHz);
        lfoGain.gain.value = Math.min(400, layer.lfoDepth);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(startOffset);
        lfo.stop(endTime);
      }

      osc.connect(filter);
      osc.start(startOffset);
      osc.stop(endTime);
    }
  }

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  const audioBase64 = audioBufferToWavBase64(rendered);
  return {
    audioBase64,
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderSpeedPitchWav(
  base64Wav: string,
  speed: number,
  pitchSemitones: number,
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const sourceBuffer = await decodeBase64Audio(base64Wav);
  const clampedSpeed = Math.max(0.65, Math.min(1.6, speed));
  const rateFactor = clampedSpeed * Math.pow(2, pitchSemitones / 12);
  const targetDuration = Math.max(0.15, sourceBuffer.duration / rateFactor);

  const offline = new OfflineAudioContext(
    sourceBuffer.numberOfChannels,
    Math.ceil(targetDuration * sourceBuffer.sampleRate),
    sourceBuffer.sampleRate,
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = rateFactor;
  src.connect(offline.destination);
  src.start(0);

  const rendered = await offline.startRendering();
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderMixedEditorAudio(params: {
  primaryBuffer: AudioBuffer;
  bgBuffer: AudioBuffer | null;
  trimStartSec: number;
  trimEndSec: number;
  primaryGain: number;
  bgGain: number;
  fadeInSec: number;
  fadeOutSec: number;
}): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const start = Math.max(0, Math.min(params.trimStartSec, params.primaryBuffer.duration - 0.1));
  const end = Math.max(start + 0.1, Math.min(params.trimEndSec, params.primaryBuffer.duration));
  const duration = end - start;
  const sampleRate = 44100;

  const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);

  const primarySrc = offline.createBufferSource();
  primarySrc.buffer = params.primaryBuffer;
  const primaryGainNode = offline.createGain();

  const pVol = Math.max(0, Math.min(1.5, params.primaryGain));
  const fadeIn = Math.min(duration * 0.45, Math.max(0, params.fadeInSec));
  const fadeOut = Math.min(duration * 0.45, Math.max(0, params.fadeOutSec));

  if (fadeIn > 0.01) {
    primaryGainNode.gain.setValueAtTime(0.0001, 0);
    primaryGainNode.gain.linearRampToValueAtTime(pVol, fadeIn);
  } else {
    primaryGainNode.gain.setValueAtTime(pVol, 0);
  }

  if (fadeOut > 0.01) {
    primaryGainNode.gain.setValueAtTime(pVol, Math.max(fadeIn, duration - fadeOut));
    primaryGainNode.gain.linearRampToValueAtTime(0.0001, duration);
  }

  primarySrc.connect(primaryGainNode);
  primaryGainNode.connect(offline.destination);
  primarySrc.start(0, start, duration);

  if (params.bgBuffer && params.bgGain > 0.01) {
    const bgSrc = offline.createBufferSource();
    bgSrc.buffer = params.bgBuffer;
    bgSrc.loop = true;
    const bgGainNode = offline.createGain();
    bgGainNode.gain.setValueAtTime(Math.max(0, Math.min(1, params.bgGain)), 0);
    if (fadeOut > 0.01) {
      bgGainNode.gain.setValueAtTime(params.bgGain, Math.max(0, duration - fadeOut));
      bgGainNode.gain.linearRampToValueAtTime(0.0001, duration);
    }
    bgSrc.connect(bgGainNode);
    bgGainNode.connect(offline.destination);
    bgSrc.start(0);
    bgSrc.stop(duration);
  }

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderProceduralMusicSketch(params: {
  genre: string;
  mood: string;
  durationSec: number;
  tempoBpm?: number;
  instruments?: string[];
}): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const duration = Math.max(4, Math.min(20, params.durationSec));
  const bpm = Math.max(50, Math.min(160, params.tempoBpm ?? 92));
  const instruments = params.instruments ?? ['Tanpura', 'Bansuri'];
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);

  const filter = offline.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = params.mood === 'Meditative' || params.mood === 'Dark' ? 1200 : 2400;
  filter.connect(offline.destination);

  // Tanpura / Drone base (Sa - Pa - Sa)
  const droneFreqs = [130.81, 196.0, 261.63];
  if (instruments.includes('Tanpura') || instruments.includes('Harmonium') || instruments.length === 0) {
    droneFreqs.forEach((freq, idx) => {
      const osc = offline.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, 0);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.0001, 0);
      g.gain.linearRampToValueAtTime(0.06, 0.5);
      g.gain.setValueAtTime(0.06, Math.max(0.6, duration - 0.8));
      g.gain.linearRampToValueAtTime(0.0001, duration);
      osc.connect(g);
      g.connect(filter);
      osc.start(0);
      osc.stop(duration);
    });
  }

  // Raga Bhupali / Yaman / Folk melodic scale
  const scale =
    params.genre.includes('Carnatic') || params.genre.includes('Devotional')
      ? [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]
      : params.genre.includes('Hip-Hop') || params.genre.includes('Electronic')
        ? [220.0, 261.63, 293.66, 329.63, 392.0, 440.0]
        : [261.63, 293.66, 349.23, 392.0, 440.0, 523.25];

  const beatSec = 60 / bpm;
  const totalBeats = Math.floor(duration / beatSec);
  const hasPluck =
    instruments.includes('Sitar') ||
    instruments.includes('Santoor') ||
    instruments.includes('Veena') ||
    instruments.includes('Sarangi');
  const hasPercussion =
    instruments.includes('Tabla') ||
    instruments.includes('Dhol') ||
    instruments.includes('Dholak') ||
    instruments.includes('Mridangam') ||
    instruments.includes('Ghatam');

  for (let b = 0; b < totalBeats; b++) {
    const t = b * beatSec;
    if (t >= duration - 0.1) break;

    // Melodic note (Bansuri / Sitar / Santoor)
    if (b % 2 === 0 || hasPluck) {
      const noteFreq = scale[(b * 3 + (params.genre.length % 5)) % scale.length];
      const osc = offline.createOscillator();
      osc.type = hasPluck ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(noteFreq, t);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + (hasPluck ? 0.015 : 0.09));
      g.gain.exponentialRampToValueAtTime(0.0001, Math.min(duration, t + beatSec * 1.4));
      osc.connect(g);
      g.connect(filter);
      osc.start(t);
      osc.stop(Math.min(duration, t + beatSec * 1.45));
    }

    // Tabla / Dhol / Mridangam rhythmic pulse
    if (hasPercussion) {
      const drumOsc = offline.createOscillator();
      drumOsc.type = 'sine';
      const isBaya = b % 4 === 0;
      drumOsc.frequency.setValueAtTime(isBaya ? 115 : 220, t);
      drumOsc.frequency.exponentialRampToValueAtTime(isBaya ? 52 : 130, t + 0.14);
      const dg = offline.createGain();
      dg.gain.setValueAtTime(0.0001, t);
      dg.gain.linearRampToValueAtTime(isBaya ? 0.22 : 0.12, t + 0.008);
      dg.gain.exponentialRampToValueAtTime(0.0001, Math.min(duration, t + 0.18));
      drumOsc.connect(dg);
      dg.connect(offline.destination);
      drumOsc.start(t);
      drumOsc.stop(Math.min(duration, t + 0.2));
    }
  }

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function fileToBase64Payload(file: File): Promise<{
  base64: string;
  mimeType: string;
}> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  return {
    base64: uint8ArrayToBase64(bytes),
    mimeType: file.type || 'audio/wav',
  };
}

export async function renderSpeechEnhancedWav(
  sourceBuffer: AudioBuffer,
  options: { clarityDb: number; warmthDb: number; compression: number },
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(
    Math.min(2, sourceBuffer.numberOfChannels),
    Math.ceil(sourceBuffer.duration * sampleRate),
    sampleRate,
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;

  const hp = offline.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 85;

  const warmth = offline.createBiquadFilter();
  warmth.type = 'lowshelf';
  warmth.frequency.value = 190;
  warmth.gain.value = Math.max(-6, Math.min(8, options.warmthDb));

  const presence = offline.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 3200;
  presence.Q.value = 1.1;
  presence.gain.value = Math.max(0, Math.min(9, options.clarityDb));

  const comp = offline.createDynamicsCompressor();
  const amount = Math.max(0, Math.min(1, options.compression));
  comp.threshold.value = -12 - amount * 16;
  comp.ratio.value = 1.5 + amount * 4.5;
  comp.attack.value = 0.005;
  comp.release.value = 0.16;

  src.connect(hp);
  hp.connect(warmth);
  warmth.connect(presence);
  presence.connect(comp);
  comp.connect(offline.destination);
  src.start(0);

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderNoiseReducedWav(
  sourceBuffer: AudioBuffer,
  options: { strength: number; humCutHz: 50 | 60 },
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(
    Math.min(2, sourceBuffer.numberOfChannels),
    Math.ceil(sourceBuffer.duration * sampleRate),
    sampleRate,
  );

  // Soft adaptive noise floor gate in time domain before spectral cleanup
  const gatedBuffer = offline.createBuffer(
    sourceBuffer.numberOfChannels,
    sourceBuffer.length,
    sourceBuffer.sampleRate,
  );
  const strength = Math.max(0.1, Math.min(1, options.strength));
  const threshold = 0.008 + strength * 0.025;
  const floorScale = 1 - strength * 0.78;

  for (let ch = 0; ch < sourceBuffer.numberOfChannels; ch++) {
    const input = sourceBuffer.getChannelData(ch);
    const out = gatedBuffer.getChannelData(ch);
    let env = 0;
    for (let i = 0; i < input.length; i++) {
      const abs = Math.abs(input[i]);
      env = abs > env ? env * 0.85 + abs * 0.15 : env * 0.996 + abs * 0.004;
      const gain = env < threshold ? floorScale : 1;
      out[i] = input[i] * gain;
    }
  }

  const src = offline.createBufferSource();
  src.buffer = gatedBuffer;

  const rumble = offline.createBiquadFilter();
  rumble.type = 'highpass';
  rumble.frequency.value = 80 + strength * 60;

  const humNotch = offline.createBiquadFilter();
  humNotch.type = 'notch';
  humNotch.frequency.value = options.humCutHz;
  humNotch.Q.value = 8;

  const hissRoll = offline.createBiquadFilter();
  hissRoll.type = 'lowpass';
  hissRoll.frequency.value = 11500 - strength * 4200;

  src.connect(rumble);
  rumble.connect(humNotch);
  humNotch.connect(hissRoll);
  hissRoll.connect(offline.destination);
  src.start(0);

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderVoiceChangedWav(
  sourceBuffer: AudioBuffer,
  options: {
    semitones: number;
    character: 'natural' | 'warm_baritone' | 'bright_podcast' | 'radio_megaphone' | 'cathedral';
  },
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const rateFactor = Math.pow(2, Math.max(-8, Math.min(8, options.semitones)) / 12);
  const sampleRate = 44100;
  const baseDur = sourceBuffer.duration / rateFactor;
  const tailDur = options.character === 'cathedral' ? 1.0 : 0.1;
  const offline = new OfflineAudioContext(
    2,
    Math.ceil((baseDur + tailDur) * sampleRate),
    sampleRate,
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = rateFactor;

  const eq = offline.createBiquadFilter();
  if (options.character === 'warm_baritone') {
    eq.type = 'lowshelf';
    eq.frequency.value = 260;
    eq.gain.value = 7;
  } else if (options.character === 'bright_podcast') {
    eq.type = 'highshelf';
    eq.frequency.value = 2800;
    eq.gain.value = 6.5;
  } else if (options.character === 'radio_megaphone') {
    eq.type = 'bandpass';
    eq.frequency.value = 1450;
    eq.Q.value = 1.6;
  } else {
    eq.type = 'peaking';
    eq.frequency.value = 1800;
    eq.gain.value = 1.5;
  }

  src.connect(eq);
  eq.connect(offline.destination);

  if (options.character === 'cathedral') {
    const conv = offline.createConvolver();
    conv.buffer = createImpulseResponse(offline, 1.5, 2.0);
    const wet = offline.createGain();
    wet.gain.value = 0.42;
    eq.connect(conv);
    conv.connect(wet);
    wet.connect(offline.destination);
  }

  src.start(0);
  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderVoiceIsolatedWav(
  sourceBuffer: AudioBuffer,
  options: { centerFocus: number; bandTightness: number },
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  const sampleRate = 44100;
  const length = sourceBuffer.length;
  const ctx = new OfflineAudioContext(1, Math.ceil(sourceBuffer.duration * sampleRate), sampleRate);

  // Mid-side vocal extraction on stereo sources (retains center L+R vocals, attenuates L-R stereo music)
  const monoBuffer = ctx.createBuffer(1, length, sourceBuffer.sampleRate);
  const out = monoBuffer.getChannelData(0);
  const left = sourceBuffer.getChannelData(0);
  const right = sourceBuffer.numberOfChannels > 1 ? sourceBuffer.getChannelData(1) : left;
  const focus = Math.max(0, Math.min(1, options.centerFocus));

  for (let i = 0; i < length; i++) {
    const mid = (left[i] + right[i]) * 0.5;
    const side = Math.abs(left[i] - right[i]) * 0.5;
    const atten = Math.max(0.08, 1 - side * (1.2 + focus * 2.5));
    out[i] = mid * atten;
  }

  const src = ctx.createBufferSource();
  src.buffer = monoBuffer;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 180 + options.bandTightness * 110;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5400 - options.bandTightness * 1400;

  src.connect(hp);
  hp.connect(lp);
  lp.connect(ctx.destination);
  src.start(0);

  const rendered = normalizeAudioBuffer(await ctx.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderMergedAudioWav(
  buffers: AudioBuffer[],
  crossfadeSec = 0.2,
): Promise<{ audioBase64: string; durationSec: number; buffer: AudioBuffer }> {
  if (buffers.length === 0) {
    throw new Error('At least one audio clip is required to merge.');
  }
  const sampleRate = 44100;
  const cf = Math.max(0, Math.min(1.5, crossfadeSec));

  let totalDuration = 0;
  const startTimes: number[] = [];
  for (let i = 0; i < buffers.length; i++) {
    const start = i === 0 ? 0 : Math.max(0, totalDuration - Math.min(cf, buffers[i].duration * 0.4));
    startTimes.push(start);
    totalDuration = Math.max(totalDuration, start + buffers[i].duration);
  }

  const offline = new OfflineAudioContext(2, Math.ceil(totalDuration * sampleRate), sampleRate);

  buffers.forEach((buf, idx) => {
    const src = offline.createBufferSource();
    src.buffer = buf;
    const gain = offline.createGain();
    const t0 = startTimes[idx];
    const tEnd = t0 + buf.duration;

    if (idx > 0 && cf > 0.02) {
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(1, t0 + Math.min(cf, buf.duration * 0.4));
    } else {
      gain.gain.setValueAtTime(1, t0);
    }

    if (idx < buffers.length - 1 && cf > 0.02) {
      const fadeOutStart = Math.max(t0, tEnd - Math.min(cf, buf.duration * 0.4));
      gain.gain.setValueAtTime(1, fadeOutStart);
      gain.gain.linearRampToValueAtTime(0.0001, tEnd);
    }

    src.connect(gain);
    gain.connect(offline.destination);
    src.start(t0);
  });

  const rendered = normalizeAudioBuffer(await offline.startRendering());
  return {
    audioBase64: audioBufferToWavBase64(rendered),
    durationSec: Math.round(rendered.duration * 10) / 10,
    buffer: rendered,
  };
}

export async function renderConvertedAudioWav(
  sourceBuffer: AudioBuffer,
  options: { targetSampleRate: 16000 | 24000 | 44100 | 48000; channels: 1 | 2; normalize: boolean },
): Promise<{ audioBase64: string; durationSec: number; byteSize: number; buffer: AudioBuffer }> {
  const sr = options.targetSampleRate;
  const offline = new OfflineAudioContext(
    options.channels,
    Math.ceil(sourceBuffer.duration * sr),
    sr,
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.connect(offline.destination);
  src.start(0);

  let rendered = await offline.startRendering();
  if (options.normalize) {
    rendered = normalizeAudioBuffer(rendered);
  }
  const wavBytes = encodeAudioBufferToWavBytes(rendered);
  return {
    audioBase64: uint8ArrayToBase64(wavBytes),
    durationSec: Math.round(rendered.duration * 10) / 10,
    byteSize: wavBytes.byteLength,
    buffer: rendered,
  };
}
