import { useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Megaphone,
  Mic,
  Radio,
  Sparkles,
} from 'lucide-react';
import {
  INDIAN_TEMPLATES,
  LANGUAGES,
  type IndianAudioTemplate,
} from '../types/studio';

interface CreatorTemplatesViewProps {
  onApplyTemplate: (template: IndianAudioTemplate) => void;
}

const CREATOR_WORKFLOWS = [
  {
    title: 'YouTube & Shorts Voiceovers',
    desc: 'High-retention Hinglish & regional hooks tuned for 9:16 vertical pacing.',
    icon: Clapperboard,
  },
  {
    title: 'Instagram Reels & Ads',
    desc: 'Punchy 15–30s promotional reads for local Indian brands and D2C launches.',
    icon: Megaphone,
  },
  {
    title: 'Podcast Intros & Outros',
    desc: 'Signature dual-speaker openers and FM-style radio imaging.',
    icon: Radio,
  },
  {
    title: 'EdTech & Explainers',
    desc: 'Clear multilingual lessons in Hindi, Odia, Tamil, Bengali, and Marathi.',
    icon: Mic,
  },
];

export function CreatorTemplatesView({ onApplyTemplate }: CreatorTemplatesViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const categories = ['All', ...Array.from(new Set(INDIAN_TEMPLATES.map((t) => t.category)))];

  const visibleTemplates = INDIAN_TEMPLATES.filter((t) =>
    categoryFilter === 'All' ? true : t.category === categoryFilter,
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Creator Workflows
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Creator Templates
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Ready-to-generate multilingual scripts for YouTubers, podcasters, educators, and regional businesses.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CREATOR_WORKFLOWS.map((wf) => {
          const Icon = wf.icon;
          return (
            <div
              key={wf.title}
              className="rounded-2xl bg-white border border-[#ECECF1] p-5 space-y-2.5 luxury-shadow"
            >
              <div className="w-9 h-9 rounded-xl bg-[#F4F2FB] flex items-center justify-center">
                <Icon className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
              </div>
              <h2 className="text-sm font-semibold text-[#252432]">{wf.title}</h2>
              <p className="text-xs text-[#777783] leading-relaxed">{wf.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
            <h2 className="text-base font-semibold text-[#252432]">
              Indian Audio Template Marketplace (10 Templates)
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[#8175C9] text-white'
                    : 'bg-white border border-[#ECECF1] text-[#777783] hover:text-[#252432]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleTemplates.map((tpl) => {
            const langLabel =
              LANGUAGES.find((l) => l.code === tpl.language)?.label ?? tpl.language;
            return (
              <div
                key={tpl.id}
                className="rounded-2xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] p-6 flex flex-col justify-between gap-4 transition-all luxury-shadow"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#252432]">{tpl.title}</h3>
                    <span className="text-xs text-[#777783] whitespace-nowrap">
                      {langLabel} · {tpl.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#777783]">{tpl.description}</p>
                  <div className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 text-xs text-[#252432] leading-relaxed">
                    {tpl.script}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#ECECF1]">
                  <span className="text-xs text-[#777783]">Voice: {tpl.voiceKey}</span>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    className="px-4 py-2 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
                  >
                    <span>Load in Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
