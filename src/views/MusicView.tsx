import { useState } from 'react';
import { AlertTriangle, Music2 } from 'lucide-react';
import { renderProceduralMusicSketch } from '../lib/audio-dsp';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import { StudioImage } from '../components/StudioImage';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import {
  INDIAN_INSTRUMENTS,
  INDIAN_MUSIC_CATEGORIES,
} from '../types/studio';
import IMG_INDIAN from '../assets/images/indian_sitar_tabla_1797509605901.jpg';
import IMG_SYNTH from '../assets/images/music_synth_workstation_1797509605728.jpg';
import IMG_DEVOTIONAL from '../assets/images/devotional_temple_bells_1797509607447.jpg';
import IMG_NATURE from '../assets/images/field_recording_nature_1797509606044.jpg';

interface MusicViewProps {
  initialFocus?: 'all' | 'indian' | 'classical';
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
}


const FEATURED_GENRE_CARDS: Array<{
  title: string;
  category: string;
  image: string;
  imageAlt: string;
  defaultInstruments: string[];
  defaultBpm: number;
  defaultMood: string;
}> = [
  {
    title: 'Indian Classical',
    category: 'Tradition',
    image: IMG_INDIAN,
    imageAlt: 'Handcrafted sitar and tabla pair for Indian classical raga sketches',
    defaultInstruments: ['Tanpura', 'Sitar', 'Tabla'],
    defaultBpm: 76,
    defaultMood: 'Meditative',
  },
  {
    title: 'Bollywood-inspired',
    category: 'Modern Film',
    image: IMG_SYNTH,
    imageAlt: 'Modern music production workstation for Bollywood-inspired compositions',
    defaultInstruments: ['Bansuri', 'Santoor', 'Dholak'],
    defaultBpm: 108,
    defaultMood: 'Romantic',
  },
  {
    title: 'Odia Folk',
    category: 'Regional East',
    image: IMG_INDIAN,
    imageAlt: 'Acoustic Indian folk instruments for Odia melodies',
    defaultInstruments: ['Bansuri', 'Dholak', 'Tanpura'],
    defaultBpm: 94,
    defaultMood: 'Festive',
  },
  {
    title: 'Sambalpuri-inspired',
    category: 'Western Odisha',
    image: IMG_INDIAN,
    imageAlt: 'Traditional percussion and sitar aesthetic for Sambalpuri rhythms',
    defaultInstruments: ['Dhol', 'Bansuri', 'Tabla'],
    defaultBpm: 122,
    defaultMood: 'Joyful',
  },
  {
    title: 'Carnatic-inspired',
    category: 'South Classical',
    image: IMG_INDIAN,
    imageAlt: 'South Indian classical strings and percussion still life',
    defaultInstruments: ['Veena', 'Mridangam', 'Ghatam'],
    defaultBpm: 88,
    defaultMood: 'Devotional',
  },
  {
    title: 'Hindustani-inspired',
    category: 'North Classical',
    image: IMG_INDIAN,
    imageAlt: 'Rosewood sitar and brass tabla for Hindustani ragas',
    defaultInstruments: ['Sitar', 'Sarangi', 'Tabla'],
    defaultBpm: 78,
    defaultMood: 'Meditative',
  },
  {
    title: 'Devotional',
    category: 'Sacred & Calm',
    image: IMG_DEVOTIONAL,
    imageAlt: 'Brass temple bells and wooden harmonium in soft morning sunlight',
    defaultInstruments: ['Tanpura', 'Harmonium', 'Bansuri'],
    defaultBpm: 68,
    defaultMood: 'Devotional',
  },
  {
    title: 'Ambient',
    category: 'Minimalist Soundscape',
    image: IMG_NATURE,
    imageAlt: 'Misty forest landscape inspiring serene ambient music',
    defaultInstruments: ['Tanpura', 'Santoor'],
    defaultBpm: 64,
    defaultMood: 'Meditative',
  },
  {
    title: 'Cinematic',
    category: 'Score & Drama',
    image: IMG_NATURE,
    imageAlt: 'Wide golden hour valley backdrop for cinematic soundtracks',
    defaultInstruments: ['Sarangi', 'Dhol', 'Tanpura'],
    defaultBpm: 92,
    defaultMood: 'Heroic',
  },
  {
    title: 'Electronic',
    category: 'Indo-Synth',
    image: IMG_SYNTH,
    imageAlt: 'Sleek white synthesizer desk for modern Indo-electronic tracks',
    defaultInstruments: ['Sitar', 'Tabla'],
    defaultBpm: 120,
    defaultMood: 'Energetic',
  },
];

const MOODS = ['Meditative', 'Joyful', 'Festive', 'Devotional', 'Heroic', 'Romantic', 'Energetic', 'Dark'];

export function MusicView({
  initialFocus = 'all',
  onOpenInEditor,
  onToast,
}: MusicViewProps) {
  const [family, setFamily] = useState<keyof typeof INDIAN_MUSIC_CATEGORIES>(
    initialFocus === 'classical'
      ? 'Classical'
      : initialFocus === 'indian'
        ? 'Traditional & Folk'
        : 'Modern Indian',
  );
  const [genre, setGenre] = useState<string>(
    initialFocus === 'classical'
      ? 'Hindustani Classical'
      : initialFocus === 'indian'
        ? 'Odissi Classical-Folk'
        : 'Odia Folk',
  );
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>([
    'Tanpura',
    'Bansuri',
    'Tabla',
  ]);
  const [mood, setMood] = useState('Festive');
  const [tempoBpm, setTempoBpm] = useState(96);
  const [instrumentalOnly, setInstrumentalOnly] = useState(true);
  const [durationSec, setDurationSec] = useState(10);
  const [prompt, setPrompt] = useState(
    'Original Indian classical & folk acoustic ensemble with expressive Bansuri melody, steady Tanpura drone, and crisp Tabla taal.',
  );

  const [isRendering, setIsRendering] = useState(false);
  const [sketchBase64, setSketchBase64] = useState('');
  const [sketchDuration, setSketchDuration] = useState(0);

  const toggleInstrument = (inst: string) => {
    setSelectedInstruments((prev) =>
      prev.includes(inst) ? prev.filter((i) => i !== inst) : [...prev, inst],
    );
  };

  const handleSelectGenreCard = (card: (typeof FEATURED_GENRE_CARDS)[number]) => {
    setGenre(card.title);
    setSelectedInstruments(card.defaultInstruments);
    setTempoBpm(card.defaultBpm);
    setMood(card.defaultMood);
    setPrompt(
      `Original ${card.title} instrumental composition featuring ${card.defaultInstruments.join(', ')} in a ${card.defaultMood.toLowerCase()} mood at ${card.defaultBpm} BPM.`,
    );
  };

  const handleRenderRagaSketch = async () => {
    setIsRendering(true);
    try {
      const res = await renderProceduralMusicSketch({
        genre,
        mood,
        durationSec,
        tempoBpm,
        instruments: selectedInstruments,
      });
      setSketchBase64(res.audioBase64);
      setSketchDuration(res.durationSec);
      onToast(
        'info',
        `Procedural ${genre} Web Audio sketch rendered (${selectedInstruments.join(', ') || 'Default'}).`,
      );
    } catch {
      onToast('error', 'Failed to render procedural music sketch.');
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {initialFocus === 'classical'
            ? 'Hindustani & Carnatic Ragas'
            : initialFocus === 'indian'
              ? 'Regional Folk Traditions'
              : 'Music & Raga Studio'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {initialFocus === 'classical'
            ? 'Classical Music'
            : initialFocus === 'indian'
              ? 'Indian Folk Music'
              : 'Music Generator'}
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Photographic genre cards across Indian Classical, regional folk, Bollywood-inspired, Ambient, and Cinematic styles with 14 Indian instruments.
        </p>
      </div>

      {/* Transparent Provider Notice */}
      <div className="rounded-2xl bg-white border border-[#B99A70]/40 p-5 flex items-start gap-3.5 luxury-shadow">
        <AlertTriangle className="w-5 h-5 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.6} />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#252432]">
            Local Procedural Synthesis Active — Neural Music Unsupported on Standard BYOK Keys
          </p>
          <p className="text-xs text-[#777783] leading-relaxed">
            Direct neural music generation is not supported on OpenAI, Google Gemini, or ElevenLabs standard BYOK keys and is kept disabled so synthetic audio is never mislabeled. Compose original procedural Raga & Taal Web Audio stems below at zero API cost and send them straight to the Audio Editor.
          </p>
        </div>
      </div>

      {/* 10 Photographic Genre Cards */}
      <section className="space-y-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
          Curated Genres
        </p>
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {FEATURED_GENRE_CARDS.map((card) => {
            const active = genre === card.title;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => handleSelectGenreCard(card)}
                className={`group text-left rounded-2xl overflow-hidden border transition-all duration-200 luxury-shadow luxury-shadow-hover ${
                  active
                    ? 'bg-[#F0EDFA] border-[#8175C9]'
                    : 'bg-white border-[#ECECF1] hover:border-[#8175C9]/50'
                }`}
              >
                <StudioImage
                  src={card.image}
                  alt={card.imageAlt}
                  aspectClass="aspect-[16/10]"
                  className="border-b border-[#ECECF1]"
                />
                <div className="p-3 sm:p-3.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#777783]">
                    {card.category}
                  </p>
                  <p
                    className={`text-sm font-semibold mt-0.5 ${
                      active ? 'text-[#8175C9]' : 'text-[#252432]'
                    }`}
                  >
                    {card.title}
                  </p>
                  <p className="text-[11px] text-[#777783] mt-1 font-mono-tabular">
                    {card.defaultBpm} BPM · {card.defaultInstruments[0]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-6 luxury-shadow">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                Regional & Tradition Library
              </label>
              <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#FAFAFC] border border-[#ECECF1]">
                {(Object.keys(INDIAN_MUSIC_CATEGORIES) as Array<keyof typeof INDIAN_MUSIC_CATEGORIES>).map(
                  (catKey) => (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => {
                        setFamily(catKey);
                        setGenre(INDIAN_MUSIC_CATEGORIES[catKey][0]);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                        family === catKey
                          ? 'bg-white text-[#8175C9] border border-[#ECECF1]'
                          : 'text-[#777783] hover:text-[#252432]'
                      }`}
                    >
                      {catKey}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {INDIAN_MUSIC_CATEGORIES[family].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    genre === g
                      ? 'bg-[#8175C9] border-[#8175C9] text-white'
                      : 'bg-[#FAFAFC] border-[#ECECF1] text-[#777783] hover:text-[#252432]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                Indian Musical Instruments ({selectedInstruments.length} selected)
              </label>
              <button
                type="button"
                onClick={() => setSelectedInstruments([])}
                className="text-xs text-[#777783] hover:text-[#252432]"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {INDIAN_INSTRUMENTS.map((inst) => {
                const active = selectedInstruments.includes(inst);
                return (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => toggleInstrument(inst)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#F0EDFA] border-[#8175C9] text-[#8175C9]'
                        : 'bg-white border-[#ECECF1] text-[#777783] hover:text-[#252432] hover:border-[#8175C9]/40'
                    }`}
                  >
                    {inst}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Mood
              </label>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
              >
                {MOODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  Tempo
                </span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {tempoBpm} BPM
                </span>
              </div>
              <input
                type="range"
                min={55}
                max={150}
                step={2}
                value={tempoBpm}
                onChange={(e) => setTempoBpm(Number(e.target.value))}
                className="studio-slider w-full mt-2.5"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Output Mode
              </label>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAFAFC] border border-[#ECECF1]">
                <button
                  type="button"
                  onClick={() => setInstrumentalOnly(true)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    instrumentalOnly
                      ? 'bg-white text-[#8175C9] border border-[#ECECF1]'
                      : 'text-[#777783]'
                  }`}
                >
                  Instrumental
                </button>
                <button
                  type="button"
                  onClick={() => setInstrumentalOnly(false)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    !instrumentalOnly
                      ? 'bg-white text-[#8175C9] border border-[#ECECF1]'
                      : 'text-[#777783]'
                  }`}
                >
                  Vocal
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Music Prompt Editor
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 text-sm text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                Sketch Duration
              </span>
              <span className="font-mono-tabular font-medium text-[#252432]">{durationSec}s</span>
            </div>
            <input
              type="range"
              min={4}
              max={20}
              step={2}
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
            <span className="text-xs text-[#777783]">
              Original synthesis only · No copyrighted track cloning
            </span>
            <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                disabled
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#777783]/70 cursor-not-allowed text-center"
              >
                Neural Music (Unsupported in BYOK)
              </button>
              <button
                type="button"
                disabled={isRendering}
                onClick={handleRenderRagaSketch}
                className="min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Music2 className="w-4 h-4" strokeWidth={1.6} />
                <span>{isRendering ? 'Rendering...' : 'Render Raga & Taal Sketch'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <LuxuryAudioPlayer
            title={`${genre} Sketch`}
            subtitle={
              sketchBase64
                ? `${selectedInstruments.slice(0, 3).join(' + ')} · ${tempoBpm} BPM · ${sketchDuration}s`
                : 'Synthesizes a non-AI procedural drone, raga scale melody, and percussive pulse.'
            }
            audioBase64={sketchBase64}
            durationSec={sketchDuration}
            downloadName={`${genre}-sketch`}
            height={88}
            onOpenInEditor={onOpenInEditor}
          />
        </div>
      </div>
    </div>
  );
}
