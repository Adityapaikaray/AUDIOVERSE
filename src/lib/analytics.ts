import { authFetch } from './firebase';
import { getRouteSeoMetadata } from './seo-catalog';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type ConversionEventType =
  | 'user_registered'
  | 'generation_success'
  | 'seo_landing_cta';

let gtagInitialized = false;

export function initGoogleAnalyticsIfConfigured(): void {
  if (typeof window === 'undefined' || gtagInitialized) return;
  const measurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim();
  if (!measurementId) return;

  gtagInitialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { send_page_view: false });

  if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js?id="]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function syncDocumentSeo(pathname: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const origin = window.location.origin;
  const meta = getRouteSeoMetadata(pathname, origin);

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:url', meta.canonicalUrl);
  upsertMeta('property', 'og:site_name', 'AUDIOVERSE AI');
  upsertMeta('property', 'og:image', meta.ogImageUrl);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', meta.ogImageUrl);
  upsertCanonical(meta.canonicalUrl);

  const existingScripts = document.head.querySelectorAll('script[data-audioverse-seo="true"]');
  existingScripts.forEach((node) => node.remove());

  for (const payload of meta.jsonLdPayloads) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-audioverse-seo', 'true');
    script.textContent = JSON.stringify(payload);
    document.head.appendChild(script);
  }

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_title: meta.title,
      page_path: meta.canonicalPath,
      page_location: meta.canonicalUrl,
    });
  }
}

export async function trackConversionEvent(params: {
  eventType: ConversionEventType;
  toolId?: string;
  language?: string;
  creditsUsed?: number;
  sourcePath?: string;
  isAuthenticated?: boolean;
  gaOnly?: boolean;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  const sourcePath = params.sourcePath || window.location.pathname || '/';

  if (typeof window.gtag === 'function') {
    const gaEventName =
      params.eventType === 'user_registered'
        ? 'sign_up'
        : params.eventType === 'generation_success'
          ? 'generate_audio'
          : 'select_content';
    window.gtag('event', gaEventName, {
      tool_id: params.toolId ?? 'studio',
      language: params.language ?? 'en-IN',
      value: params.creditsUsed ?? 0,
      source_path: sourcePath,
    });
  }

  if (params.gaOnly) return;

  try {
    const payload = {
      eventType: params.eventType,
      toolId: params.toolId ?? 'studio',
      language: params.language ?? 'en-IN',
      creditsUsed: params.creditsUsed ?? 0,
      sourcePath,
      metadata: params.metadata ?? {},
    };

    if (params.isAuthenticated) {
      await authFetch('/api/analytics/conversion', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } else {
      await fetch('/api/analytics/conversion-public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
  } catch {
    // Non-blocking conversion telemetry
  }
}
