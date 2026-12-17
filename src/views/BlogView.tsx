import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Download } from 'lucide-react';
import { trackConversionEvent } from '../lib/analytics';
import {
  BLOG_POSTS,
  findBlogPostByPath,
  getAudioSamplesByIds,
  SEO_LANDING_PAGES,
} from '../lib/seo-catalog';
import type { NavViewId } from '../types/studio';

interface BlogViewProps {
  currentPath: string;
  isAuthenticated: boolean;
  onNavigatePath: (path: string) => void;
  onNavigateView: (view: NavViewId) => void;
}

export function BlogView({
  currentPath,
  isAuthenticated,
  onNavigatePath,
  onNavigateView,
}: BlogViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const activeArticle = findBlogPostByPath(currentPath);

  const categories = ['All', ...Array.from(new Set(BLOG_POSTS.map((p) => p.category)))];

  if (activeArticle) {
    const sample = activeArticle.sampleId
      ? getAudioSamplesByIds([activeArticle.sampleId])[0]
      : undefined;

    return (
      <article className="space-y-10 max-w-4xl mx-auto">
        <div className="space-y-4">
          <a
            href="/blog"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/blog');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8175C9] hover:text-[#6E62B6]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Tutorials</span>
          </a>

          <header className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-10 space-y-5 luxury-shadow">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#777783]">
              <span className="text-[#8175C9] font-medium">{activeArticle.category}</span>
              <span aria-hidden="true">·</span>
              <time dateTime={activeArticle.publishedAt}>{activeArticle.publishedAt}</time>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.readMinutes} min read</span>
            </div>

            <h1
              className="text-2xl sm:text-4xl font-semibold text-[#252432] tracking-[-0.03em] leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              {activeArticle.title}
            </h1>

            <p className="text-sm sm:text-base text-[#777783] leading-[1.7]">
              {activeArticle.excerpt}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  void trackConversionEvent({
                    eventType: 'seo_landing_cta',
                    toolId: activeArticle.relatedStudioView,
                    sourcePath: activeArticle.path,
                    isAuthenticated,
                  });
                  onNavigateView(activeArticle.relatedStudioView);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center gap-2 transition-colors"
              >
                <span>{activeArticle.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={activeArticle.relatedLandingPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(activeArticle.relatedLandingPath);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-sm font-medium text-[#252432] flex items-center transition-colors"
              >
                View Feature Overview
              </a>
            </div>
          </header>
        </div>

        {sample && (
          <figure className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-3 luxury-shadow">
            <div className="flex items-center justify-between gap-2 text-xs text-[#777783]">
              <span>Reference Studio Sample · {sample.languageLabel}</span>
              <span className="font-mono-tabular">{sample.durationSec.toFixed(1)}s · WAV</span>
            </div>
            <p className="text-sm font-semibold text-[#252432]">{sample.title}</p>
            <p className="text-xs text-[#777783]">{sample.alt}</p>
            <audio
              controls
              preload="none"
              src={sample.src}
              aria-label={sample.alt}
              className="w-full h-10"
            />
            <figcaption className="flex items-center justify-between text-xs text-[#777783] pt-1">
              <span>{sample.caption}</span>
              <a
                href={sample.src}
                download={sample.fileName}
                className="text-[#8175C9] hover:text-[#6E62B6] font-medium flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample</span>
              </a>
            </figcaption>
          </figure>
        )}

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-10 space-y-8 luxury-shadow">
          {activeArticle.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="text-xl font-semibold text-[#252432] tracking-[-0.015em]">
                {section.heading}
              </h2>
              {section.paragraphs.map((para, i) => (
                <p key={i} className="text-sm sm:text-[15px] text-[#252432]/85 leading-[1.8]">
                  {para}
                </p>
              ))}
            </section>
          ))}
        </div>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#252432]">Continue Reading</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {BLOG_POSTS.filter((p) => p.slug !== activeArticle.slug)
              .slice(0, 2)
              .map((other) => (
                <a
                  key={other.slug}
                  href={other.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePath(other.path);
                  }}
                  className="rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 p-5 space-y-2 transition-colors luxury-shadow"
                >
                  <p className="text-xs text-[#777783]">
                    {other.category} · {other.readMinutes} min read
                  </p>
                  <p className="text-sm font-semibold text-[#252432]">{other.title}</p>
                </a>
              ))}
          </div>
        </section>
      </article>
    );
  }

  const filteredPosts =
    selectedCategory === 'All'
      ? BLOG_POSTS
      : BLOG_POSTS.filter((p) => p.category === selectedCategory);

  return (
    <div className="space-y-10">
      <header className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-10 space-y-4 luxury-shadow">
        <div className="flex items-center gap-2 text-xs text-[#8175C9] font-medium">
          <BookOpen className="w-4 h-4" strokeWidth={1.6} />
          <span>AUDIOVERSE Editorial</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold text-[#252432] tracking-[-0.03em]">
          AI Audio & Indian Language Production Blog
        </h1>
        <p className="text-sm sm:text-base text-[#777783] max-w-2xl leading-[1.7]">
          Practical guides on regional text-to-speech script hygiene, Hinglish narration, two-speaker Indian podcasts, AI dubbing workflows, and devotional acoustic synthesis.
        </p>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] w-fit max-w-full">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#8175C9] text-white'
                  : 'text-[#777783] hover:text-[#252432]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPosts.map((post) => (
          <a
            key={post.slug}
            href={post.path}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(post.path);
            }}
            className="rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 p-6 flex flex-col justify-between gap-4 transition-colors luxury-shadow"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-[#777783]">
                <span>{post.category}</span>
                <span aria-hidden="true">·</span>
                <span>{post.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span>{post.readMinutes} min</span>
              </div>
              <h2 className="text-lg font-semibold text-[#252432] leading-snug">
                {post.title}
              </h2>
              <p className="text-sm text-[#777783] leading-relaxed">{post.excerpt}</p>
            </div>
            <span className="text-xs font-medium text-[#8175C9] flex items-center gap-1 pt-2 border-t border-[#ECECF1]">
              <span>Read Tutorial</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </a>
        ))}
      </section>

      <section className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-8 space-y-4 luxury-shadow">
        <h2 className="text-lg font-semibold text-[#252432]">
          Language & Studio Landing Hubs
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SEO_LANDING_PAGES.map((landing) => (
            <a
              key={landing.id}
              href={landing.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath(landing.path);
              }}
              className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] p-3.5 transition-colors"
            >
              <p className="text-xs font-semibold text-[#252432]">{landing.primaryKeyword}</p>
              <p className="text-[11px] text-[#777783] mt-0.5 truncate">{landing.path}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
