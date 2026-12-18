import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Download,
  Info,
  Play,
  Volume2,
} from 'lucide-react';
import { trackConversionEvent } from '../lib/analytics';
import {
  findBlogPostByPath,
  findSeoLandingByPath,
  getAudioSamplesByIds,
  LANGUAGES,
  SEO_LANDING_PAGES,
  type SeoLandingId,
} from '../lib/seo-catalog';
import type { NavViewId } from '../types/studio';

interface SeoLandingViewProps {
  viewId: SeoLandingId;
  isAuthenticated: boolean;
  onNavigatePath: (path: string) => void;
  onNavigateView: (view: NavViewId) => void;
}

export function SeoLandingView({
  viewId,
  isAuthenticated,
  onNavigatePath,
  onNavigateView,
}: SeoLandingViewProps) {
  const page =
    SEO_LANDING_PAGES.find((p) => p.id === viewId) ?? SEO_LANDING_PAGES[0];
  const samples = getAudioSamplesByIds(page.sampleIds);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [playingSampleId, setPlayingSampleId] = useState<string | null>(null);

  const showLanguageMatrix =
    page.id === 'seo_voice_india' || page.id === 'seo_indian_tts';

  const handlePrimaryAction = () => {
    void trackConversionEvent({
      eventType: 'seo_landing_cta',
      toolId: page.targetStudioView,
      language: page.languageCode ?? 'en-IN',
      sourcePath: page.path,
      isAuthenticated,
      metadata: { cta: page.ctaLabel },
    });
    onNavigateView(page.targetStudioView);
  };

  return (
    <article className="space-y-12">
      {/* Breadcrumb + Hero */}
      <header className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-10 space-y-6 luxury-shadow">
        <nav aria-label="Page hierarchy" className="flex flex-wrap items-center gap-2 text-xs text-[#777783]">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/');
            }}
            className="hover:text-[#252432] transition-colors"
          >
            AUDIOVERSE AI
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-[#8175C9] font-medium">{page.eyebrow}</span>
        </nav>

        <div className="max-w-3xl space-y-4">
          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#252432] tracking-[-0.03em] leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            {page.h1}
          </h1>
          <p className="text-sm sm:text-base text-[#777783] leading-[1.7]">
            {page.leadParagraph}
          </p>
        </div>

        {page.honestScopeNote && (
          <div className="rounded-xl bg-[#FAFAFC] border border-[#B99A70]/45 p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-xs text-[#252432] leading-relaxed">{page.honestScopeNote}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="min-h-[44px] px-6 py-3 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <span>{page.ctaLabel}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onNavigateView(page.secondaryView)}
            className="min-h-[44px] px-6 py-3 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-sm font-medium text-[#252432] transition-colors whitespace-nowrap"
          >
            {page.secondaryCtaLabel}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#ECECF1] text-xs">
          <div>
            <p className="text-[#777783]">Audio Output</p>
            <p className="font-semibold text-[#252432] mt-1 font-mono-tabular">24kHz Lossless WAV</p>
          </div>
          <div>
            <p className="text-[#777783]">Primary Focus</p>
            <p className="font-semibold text-[#252432] mt-1">{page.primaryKeyword}</p>
          </div>
          <div>
            <p className="text-[#777783]">Execution Model</p>
            <p className="font-semibold text-[#252432] mt-1 font-mono-tabular">Bring Your Own Key (BYOK)</p>
          </div>
        </div>
      </header>

      {/* Real Playable Studio Audio Samples */}
      {samples.length > 0 && (
        <section aria-labelledby="audio-samples-heading" className="space-y-5">
          <div>
            <h2
              id="audio-samples-heading"
              className="text-xl sm:text-2xl font-semibold text-[#252432] tracking-[-0.02em]"
            >
              Studio Audio Samples ({samples.length})
            </h2>
            <p className="text-sm text-[#777783] mt-1">
              Unedited studio recordings rendered with {samples[0]?.engine} — verify pronunciation, cadence, and acoustic depth directly.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {samples.map((sample) => (
              <figure
                key={sample.id}
                className="rounded-2xl bg-white border border-[#ECECF1] p-5 flex flex-col justify-between gap-4 luxury-shadow"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#777783]">
                    <span>{sample.languageLabel}</span>
                    <span className="font-mono-tabular">{sample.durationSec.toFixed(1)}s · WAV</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#252432]">{sample.title}</h3>
                  <p className="text-xs text-[#777783] leading-relaxed">{sample.alt}</p>
                  <blockquote className="text-xs text-[#252432] bg-[#FAFAFC] border border-[#ECECF1] rounded-xl p-3 leading-relaxed">
                    “{sample.transcript}”
                  </blockquote>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#ECECF1]">
                  <audio
                    controls
                    preload="none"
                    src={sample.src}
                    aria-label={sample.alt}
                    onPlay={() => setPlayingSampleId(sample.id)}
                    onPause={() => setPlayingSampleId(null)}
                    onEnded={() => setPlayingSampleId(null)}
                    className="w-full h-10"
                  />
                  <figcaption className="flex items-center justify-between gap-2 text-[11px] text-[#777783]">
                    <span className="flex items-center gap-1.5 truncate">
                      {playingSampleId === sample.id ? (
                        <Volume2 className="w-3.5 h-3.5 text-[#8175C9] shrink-0" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-[#777783] shrink-0" />
                      )}
                      <span className="truncate">{sample.caption}</span>
                    </span>
                    <a
                      href={sample.src}
                      download={sample.fileName}
                      className="text-[#8175C9] hover:text-[#6E62B6] font-medium flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3 h-3" />
                      <span>WAV</span>
                    </a>
                  </figcaption>
                </div>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Core Capabilities */}
      <section aria-labelledby="capabilities-heading" className="space-y-5">
        <div>
          <h2
            id="capabilities-heading"
            className="text-xl sm:text-2xl font-semibold text-[#252432] tracking-[-0.02em]"
          >
            Engine Capabilities & Language Fidelity
          </h2>
          <p className="text-sm text-[#777783] mt-1">
            Built directly on AUDIOVERSE AI’s verified speech, script preparation, and browser DSP architecture.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {page.capabilities.map((cap, idx) => (
            <div
              key={cap.title}
              className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-2 luxury-shadow"
            >
              <p className="text-xs font-mono-tabular text-[#8175C9]">
                0{idx + 1}. Capability
              </p>
              <h3 className="text-base font-semibold text-[#252432]">{cap.title}</h3>
              <p className="text-sm text-[#777783] leading-relaxed">{cap.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Indian Languages Transparency Matrix */}
      {showLanguageMatrix && (
        <section
          aria-labelledby="languages-matrix-heading"
          className="rounded-2xl bg-white border border-[#ECECF1] p-5 sm:p-6 space-y-4 luxury-shadow"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="languages-matrix-heading"
                className="text-lg sm:text-xl font-semibold text-[#252432]"
              >
                14 Indian Languages & Provider Verification Matrix
              </h2>
              <p className="text-xs text-[#777783] mt-1">
                Accurate reporting of Native Gemini TTS support alongside transparent Phonetic Fallback locales.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('tts')}
              className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] self-start sm:self-auto whitespace-nowrap"
            >
              Open TTS Workspace →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                  <th className="py-2.5 px-3 font-medium">Language</th>
                  <th className="py-2.5 px-3 font-medium">Native Script</th>
                  <th className="py-2.5 px-3 font-medium">Region</th>
                  <th className="py-2.5 px-3 font-medium">Engine Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECF1]">
                {LANGUAGES.filter((l) => l.code.endsWith('-IN')).map((lang) => (
                  <tr key={lang.code}>
                    <td className="py-2.5 px-3 font-medium text-[#252432]">
                      {lang.label} <span className="text-[#777783]">({lang.code})</span>
                    </td>
                    <td className="py-2.5 px-3 text-[#252432]">
                      {lang.nativeName} · {lang.script}
                    </td>
                    <td className="py-2.5 px-3 text-[#777783]">{lang.region}</td>
                    <td
                      className={`py-2.5 px-3 font-medium ${
                        lang.providerStatus === 'Verified Native'
                          ? 'text-[#389B75]'
                          : 'text-[#B99A70]'
                      }`}
                    >
                      {lang.providerStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3-Step Workflow */}
      <section aria-labelledby="workflow-heading" className="space-y-5">
        <h2
          id="workflow-heading"
          className="text-xl sm:text-2xl font-semibold text-[#252432] tracking-[-0.02em]"
        >
          Production Workflow
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {page.workflowSteps.map((step) => (
            <div
              key={step.step}
              className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-2 luxury-shadow"
            >
              <span className="text-xs font-mono-tabular font-semibold text-[#B99A70]">
                Step {step.step}
              </span>
              <h3 className="text-base font-semibold text-[#252432]">{step.title}</h3>
              <p className="text-sm text-[#777783] leading-relaxed">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section aria-labelledby="faq-heading" className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-8 space-y-5 luxury-shadow">
        <div>
          <h2 id="faq-heading" className="text-xl sm:text-2xl font-semibold text-[#252432]">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-[#777783] mt-1">
            Practical answers about {page.primaryKeyword} capabilities, scripts, and audio formats.
          </p>
        </div>

        <div className="divide-y divide-[#ECECF1]">
          {page.faqs.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={faq.question} className="py-4 first:pt-1 last:pb-1">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm sm:text-base font-medium text-[#252432]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#777783] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#8175C9]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="text-sm text-[#777783] leading-relaxed pt-2 pr-6">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Internal Cross-Links */}
      <section aria-labelledby="related-guides-heading" className="space-y-4">
        <h2 id="related-guides-heading" className="text-base font-semibold text-[#252432]">
          Explore Related Indian Audio Studios & Guides
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {page.relatedPaths.map((relPath) => {
            const relLanding = findSeoLandingByPath(relPath);
            const relBlog = findBlogPostByPath(relPath);
            const title = relLanding?.h1 || relBlog?.title || relPath;
            const summary =
              relLanding?.metaDescription ||
              relBlog?.excerpt ||
              'Explore AUDIOVERSE AI guide';
            return (
              <a
                key={relPath}
                href={relPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(relPath);
                }}
                className="rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 p-5 flex flex-col justify-between gap-3 transition-colors luxury-shadow"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-[#252432]">{title}</p>
                  <p className="text-xs text-[#777783] leading-relaxed">{summary}</p>
                </div>
                <span className="text-xs font-medium text-[#8175C9]">Read Guide →</span>
              </a>
            );
          })}
        </div>
      </section>
    </article>
  );
}
