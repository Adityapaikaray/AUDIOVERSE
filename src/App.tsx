import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { initGoogleAnalyticsIfConfigured, syncDocumentSeo, trackConversionEvent } from './lib/analytics';
import { decodeBase64Audio, getAudioContext } from './lib/audio-dsp';
import { getNavItemById, resolveViewFromPath } from './lib/navigation';
import type { SeoLandingId } from './lib/seo-catalog';
import { MiniPlayerBar, type ActiveAudioTrack } from './components/MiniPlayerBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SidebarDrawer } from './components/SidebarDrawer';
import { StudioHeader } from './components/StudioHeader';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { AudioverseIntro } from './components/AudioverseIntro';
import { DashboardView } from './views/DashboardView';
import type { RegionalLanguageStudioId } from './views/RegionalStudioView';
import type {
  CustomVoiceRecord,
  DashboardPayload,
  GenerationRecord,
  IndianAudioTemplate,
  NavViewId,
  ProjectRecord,
  ProviderConnectionSummary,
  ProviderPreferences,
  UiLocale,
} from './types/studio';

const TtsView = lazy(() => import('./views/TtsView').then((m) => ({ default: m.TtsView })));
const OdiaStudioView = lazy(() =>
  import('./views/OdiaStudioView').then((m) => ({ default: m.OdiaStudioView })),
);
const RegionalStudioView = lazy(() =>
  import('./views/RegionalStudioView').then((m) => ({ default: m.RegionalStudioView })),
);
const MusicView = lazy(() => import('./views/MusicView').then((m) => ({ default: m.MusicView })));
const SfxView = lazy(() => import('./views/SfxView').then((m) => ({ default: m.SfxView })));
const DevotionalStudioView = lazy(() =>
  import('./views/DevotionalStudioView').then((m) => ({ default: m.DevotionalStudioView })),
);
const CreatorTemplatesView = lazy(() =>
  import('./views/CreatorTemplatesView').then((m) => ({ default: m.CreatorTemplatesView })),
);
const VoicesView = lazy(() =>
  import('./views/VoicesView').then((m) => ({ default: m.VoicesView })),
);
const EditorView = lazy(() =>
  import('./views/EditorView').then((m) => ({ default: m.EditorView })),
);
const ProjectsView = lazy(() =>
  import('./views/ProjectsView').then((m) => ({ default: m.ProjectsView })),
);
const HistoryView = lazy(() =>
  import('./views/HistoryView').then((m) => ({ default: m.HistoryView })),
);
const SettingsView = lazy(() =>
  import('./views/SettingsView').then((m) => ({ default: m.SettingsView })),
);
const CreativeStudioToolView = lazy(() =>
  import('./views/CreativeStudioToolView').then((m) => ({ default: m.CreativeStudioToolView })),
);
const AudioDspToolView = lazy(() =>
  import('./views/AudioDspToolView').then((m) => ({ default: m.AudioDspToolView })),
);
const TranscriptionView = lazy(() =>
  import('./views/TranscriptionView').then((m) => ({ default: m.TranscriptionView })),
);
const TranslationDubbingView = lazy(() =>
  import('./views/TranslationDubbingView').then((m) => ({ default: m.TranslationDubbingView })),
);
const AudioUtilityView = lazy(() =>
  import('./views/AudioUtilityView').then((m) => ({ default: m.AudioUtilityView })),
);
const CreditsUsageView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.CreditsUsageView })),
);
const DiscoverView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.DiscoverView })),
);
const FavoritesView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.FavoritesView })),
);
const HelpSupportView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.HelpSupportView })),
);
const ProfileView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.ProfileView })),
);
const SubscriptionView = lazy(() =>
  import('./views/LibraryAccountViews').then((m) => ({ default: m.SubscriptionView })),
);
const SeoLandingView = lazy(() =>
  import('./views/SeoLandingView').then((m) => ({ default: m.SeoLandingView })),
);
const BlogView = lazy(() =>
  import('./views/BlogView').then((m) => ({ default: m.BlogView })),
);

function StudioViewFallback() {
  return (
    <div
      className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-10 space-y-4 luxury-shadow"
      aria-busy="true"
      aria-label="Loading studio workspace"
    >
      <div className="h-3 w-28 rounded-full bg-[#F0EDFA] animate-pulse" />
      <div className="h-7 w-64 max-w-full rounded-xl bg-[#F4F4F8] animate-pulse" />
      <div className="h-4 w-96 max-w-full rounded-lg bg-[#FAFAFC] animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
        <div className="h-40 rounded-2xl bg-[#FAFAFC] border border-[#ECECF1] animate-pulse" />
        <div className="h-40 rounded-2xl bg-[#FAFAFC] border border-[#ECECF1] animate-pulse" />
      </div>
    </div>
  );
}

class StudioErrorBoundary extends Component<
  { children: ReactNode; resetKey: string; onResetToDashboard: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; resetKey: string; onResetToDashboard: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-8 text-center space-y-4 luxury-shadow">
          <h2 className="text-lg font-semibold text-[#252432]">
            Workspace View Interrupted
          </h2>
          <p className="text-sm text-[#777783] max-w-md mx-auto">
            This studio section could not be rendered right now. Your saved projects and API connections remain safe.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 rounded-xl border border-[#ECECF1] text-xs font-medium text-[#252432] hover:border-[#8175C9]"
            >
              Retry View
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onResetToDashboard();
              }}
              className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium hover:bg-[#6E62B6]"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const REGIONAL_STUDIO_SET = new Set<RegionalLanguageStudioId>([
  'hindi_studio',
  'bengali_studio',
  'tamil_studio',
  'telugu_studio',
  'punjabi_studio',
  'marathi_studio',
]);

const SEO_LANDING_SET = new Set<SeoLandingId>([
  'seo_voice_india',
  'seo_indian_tts',
  'seo_hindi_tts',
  'seo_odia_tts',
  'seo_bengali_tts',
  'seo_tamil_tts',
  'seo_telugu_tts',
  'seo_sfx',
  'seo_dubbing',
  'seo_podcast',
  'seo_devotional',
  'seo_music',
]);

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname || '/';
    }
    return '/';
  });

  const [activeView, setActiveView] = useState<NavViewId>(() => {
    if (typeof window !== 'undefined') {
      return resolveViewFromPath(window.location.pathname);
    }
    return 'dashboard';
  });

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem('audioverse_sidebar_open');
    return saved === null ? true : saved === 'true';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [uiLocale, setUiLocale] = useState<UiLocale>(() => {
    const saved = localStorage.getItem('audioverse_ui_locale');
    if (saved === 'hi' || saved === 'or' || saved === 'bn' || saved === 'ta') return saved;
    return 'en';
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [providerConnections, setProviderConnections] = useState<ProviderConnectionSummary[]>([]);
  const [providerPreferences, setProviderPreferences] = useState<ProviderPreferences | undefined>(
    undefined,
  );
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const [editorTrack, setEditorTrack] = useState<ActiveAudioTrack | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<IndianAudioTemplate | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Global Mini Player state
  const [miniTrack, setMiniTrack] = useState<ActiveAudioTrack | null>(null);
  const [miniPlaying, setMiniPlaying] = useState(false);
  const [miniTime, setMiniTime] = useState(0);
  const [miniDuration, setMiniDuration] = useState(0);
  const [miniVolume, setMiniVolume] = useState(0.9);
  const [miniSpeed, setMiniSpeed] = useState(1);

  const miniBufferRef = useRef<AudioBuffer | null>(null);
  const miniSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const miniGainRef = useRef<GainNode | null>(null);
  const miniRafRef = useRef<number | null>(null);
  const miniStartCtxRef = useRef(0);
  const miniOffsetRef = useRef(0);
  const miniSpeedRef = useRef(miniSpeed);
  miniSpeedRef.current = miniSpeed;
  const miniVolumeRef = useRef(miniVolume);
  miniVolumeRef.current = miniVolume;

  const navigateTo = useCallback((nextView: NavViewId) => {
    setActiveView(nextView);
    const navItem = getNavItemById(nextView);
    setCurrentPath(navItem.path);
    if (typeof window !== 'undefined' && window.location.pathname !== navItem.path) {
      window.history.pushState({ view: nextView }, '', navItem.path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToPath = useCallback((nextPath: string) => {
    const clean = nextPath.replace(/\/+$/, '') || '/';
    const resolvedView = resolveViewFromPath(clean);
    setActiveView(resolvedView);
    setCurrentPath(clean);
    if (typeof window !== 'undefined' && window.location.pathname !== clean) {
      window.history.pushState({ view: resolvedView }, '', clean);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    initGoogleAnalyticsIfConfigured();
  }, []);

  useEffect(() => {
    syncDocumentSeo(currentPath);
  }, [currentPath, activeView]);

  useEffect(() => {
    const handlePopState = () => {
      const nextPath = window.location.pathname || '/';
      setCurrentPath(nextPath);
      setActiveView(resolveViewFromPath(nextPath));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (mobileNavOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileNavOpen]);

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileNavOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        localStorage.setItem('audioverse_sidebar_open', String(next));
        return next;
      });
    }
  };

  const handleCloseDesktopSidebar = () => {
    setDesktopSidebarOpen(false);
    localStorage.setItem('audioverse_sidebar_open', 'false');
  };

  const handleChangeUiLocale = (next: UiLocale) => {
    setUiLocale(next);
    localStorage.setItem('audioverse_ui_locale', next);
  };

  const addToast = useCallback((kind: ToastItem['kind'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const stopMiniPlayer = useCallback(() => {
    if (miniSourceRef.current) {
      try {
        miniSourceRef.current.onended = null;
        miniSourceRef.current.stop();
      } catch {
        // ignore
      }
      miniSourceRef.current = null;
    }
    miniGainRef.current = null;
    if (miniRafRef.current) {
      cancelAnimationFrame(miniRafRef.current);
      miniRafRef.current = null;
    }
    setMiniPlaying(false);
  }, []);

  const startMiniAt = useCallback(
    (buffer: AudioBuffer, seekSec: number, rateOverride?: number) => {
      stopMiniPlayer();
      const rate = rateOverride ?? miniSpeedRef.current;
      const ctx = getAudioContext();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;

      const gain = ctx.createGain();
      gain.gain.value = miniVolumeRef.current;
      src.connect(gain);
      gain.connect(ctx.destination);

      const safeOffset = Math.max(0, Math.min(seekSec, Math.max(0, buffer.duration - 0.02)));
      miniOffsetRef.current = safeOffset;
      miniStartCtxRef.current = ctx.currentTime;

      src.onended = () => {
        setMiniPlaying(false);
        setMiniTime(0);
        miniOffsetRef.current = 0;
        if (miniRafRef.current) cancelAnimationFrame(miniRafRef.current);
      };

      src.start(0, safeOffset);
      miniSourceRef.current = src;
      miniGainRef.current = gain;
      setMiniPlaying(true);

      const tick = () => {
        const elapsed = (ctx.currentTime - miniStartCtxRef.current) * rate + miniOffsetRef.current;
        if (elapsed >= buffer.duration) {
          setMiniTime(buffer.duration);
          return;
        }
        setMiniTime(elapsed);
        miniRafRef.current = requestAnimationFrame(tick);
      };
      miniRafRef.current = requestAnimationFrame(tick);
    },
    [stopMiniPlayer],
  );

  const handlePlayTrack = useCallback(
    async (track: ActiveAudioTrack) => {
      try {
        setMiniTrack(track);
        const buf = await decodeBase64Audio(track.audioBase64);
        miniBufferRef.current = buf;
        setMiniDuration(buf.duration);
        setMiniTime(0);
        startMiniAt(buf, 0);
      } catch {
        addToast('error', 'Could not decode audio track.');
      }
    },
    [addToast, startMiniAt],
  );

  const loadBootstrap = useCallback(async () => {
    setLoadingDashboard(true);
    try {
      const res = await authFetch('/api/studio/bootstrap');
      const json = (await res.json()) as DashboardPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Failed to load studio data.');
      setDashboard(json);
      setProviderConnections(json.providerConnections ?? []);
      setProviderPreferences(json.providerPreferences);
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoadingDashboard(false);
    }
  }, [addToast]);

  const registeredTrackedUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        const isFirstSession =
          Boolean(fbUser.metadata.creationTime) &&
          fbUser.metadata.creationTime === fbUser.metadata.lastSignInTime;
        if (isFirstSession && registeredTrackedUidRef.current !== fbUser.uid) {
          registeredTrackedUidRef.current = fbUser.uid;
          void trackConversionEvent({
            eventType: 'user_registered',
            toolId: 'firebase_google_auth',
            language: 'en-IN',
            sourcePath: window.location.pathname || '/',
            isAuthenticated: true,
            gaOnly: true,
          });
        }
        void loadBootstrap();
      } else {
        setDashboard(null);
        setProviderConnections([]);
        setProviderPreferences(undefined);
      }
    });
    return () => unsub();
  }, [loadBootstrap]);

  useEffect(() => () => stopMiniPlayer(), [stopMiniPlayer]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      addToast('success', 'Signed in to AUDIOVERSE AI.');
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    stopMiniPlayer();
    setMiniTrack(null);
    await logOut();
    addToast('info', 'Signed out.');
  };

  const handleOpenInEditor = (track: ActiveAudioTrack) => {
    stopMiniPlayer();
    setEditorTrack(track);
    navigateTo('editor');
  };

  const handleApplyTemplate = (tpl: IndianAudioTemplate) => {
    setSelectedTemplate(tpl);
    navigateTo(tpl.targetView);
    addToast('info', `Loaded "${tpl.title}" template.`);
  };

  const handleGenerationCreated = (gen: GenerationRecord) => {
    void trackConversionEvent({
      eventType: 'generation_success',
      toolId: gen.type,
      language: gen.language || 'en-IN',
      sourcePath: currentPath,
      isAuthenticated: Boolean(firebaseUser),
      gaOnly: true,
      metadata: {
        category: gen.category,
        durationSec: gen.durationSec,
      },
    });
    setDashboard((prev) => {
      if (!prev) return prev;
      const updatedGens = [gen, ...prev.recentGenerations];
      return {
        ...prev,
        stats: {
          ...prev.stats,
          totalGenerated: prev.stats.totalGenerated + 1,
          totalSeconds: Math.round((prev.stats.totalSeconds + gen.durationSec) * 10) / 10,
        },
        recentGenerations: updatedGens,
      };
    });
    void loadBootstrap();
  };

  const handleGenerationDeleted = (id: number) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            recentGenerations: prev.recentGenerations.filter((g) => g.id !== id),
            stats: {
              ...prev.stats,
              totalGenerated: Math.max(0, prev.stats.totalGenerated - 1),
            },
          }
        : prev,
    );
  };

  const handleGenerationUpdated = (updated: GenerationRecord) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            recentGenerations: prev.recentGenerations.map((g) =>
              g.id === updated.id ? updated : g,
            ),
          }
        : prev,
    );
  };

  const handleProjectCreated = (project: ProjectRecord) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            recentProjects: [project, ...prev.recentProjects],
            stats: { ...prev.stats, totalProjects: prev.stats.totalProjects + 1 },
          }
        : prev,
    );
  };

  const handleProjectUpdated = (updated: ProjectRecord) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            recentProjects: prev.recentProjects.map((p) =>
              p.id === updated.id ? { ...p, ...updated } : p,
            ),
          }
        : prev,
    );
  };

  const handleProjectDeleted = (id: number) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            recentProjects: prev.recentProjects.filter((p) => p.id !== id),
            stats: { ...prev.stats, totalProjects: Math.max(0, prev.stats.totalProjects - 1) },
          }
        : prev,
    );
  };

  const handleToggleFavoriteLocal = (voiceId: string, favorited: boolean) => {
    setDashboard((prev) => {
      if (!prev) return prev;
      const nextFavs = favorited
        ? Array.from(new Set([...prev.favoriteVoiceIds, voiceId]))
        : prev.favoriteVoiceIds.filter((id) => id !== voiceId);
      return {
        ...prev,
        favoriteVoiceIds: nextFavs,
        stats: { ...prev.stats, favoriteVoicesCount: nextFavs.length },
      };
    });
  };

  const handleCustomVoiceAdded = (voice: CustomVoiceRecord) => {
    setDashboard((prev) =>
      prev ? { ...prev, customVoices: [voice, ...prev.customVoices] } : prev,
    );
  };

  const handleCustomVoiceDeleted = (id: number) => {
    setDashboard((prev) =>
      prev
        ? { ...prev, customVoices: prev.customVoices.filter((v) => v.id !== id) }
        : prev,
    );
  };

  const connectedProvidersCount = providerConnections.filter(
    (c) => c.connectionStatus === 'connected',
  ).length;
  const attentionProvidersCount = providerConnections.filter(
    (c) => c.connectionStatus === 'attention',
  ).length;
  const openConnections = () => navigateTo('settings');

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#252432] flex">
      <SidebarDrawer
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileNavOpen}
        activeView={activeView}
        uiLocale={uiLocale}
        connectedProvidersCount={connectedProvidersCount}
        attentionProvidersCount={attentionProvidersCount}
        isAuthenticated={Boolean(firebaseUser)}
        onSelectView={navigateTo}
        onCloseDesktop={handleCloseDesktopSidebar}
        onCloseMobile={() => setMobileNavOpen(false)}
        onSignIn={handleSignIn}
      />

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          desktopSidebarOpen ? 'lg:pl-[280px]' : 'lg:pl-0'
        }`}
      >
        <StudioHeader
          activeView={activeView}
          uiLocale={uiLocale}
          desktopSidebarOpen={desktopSidebarOpen}
          mobileSidebarOpen={mobileNavOpen}
          firebaseUser={firebaseUser}
          authReady={authReady}
          userProfile={dashboard?.user ?? null}
          providerConnections={providerConnections}
          recentGenerations={dashboard?.recentGenerations ?? []}
          recentProjects={dashboard?.recentProjects ?? []}
          onToggleSidebar={handleToggleSidebar}
          onSelectView={navigateTo}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        {/* Active View Viewport */}
        <main
          className={`flex-1 px-3.5 sm:px-6 lg:px-10 py-6 sm:py-8 max-w-7xl w-full mx-auto ${
            miniTrack ? 'pb-36 md:pb-28' : ''
          }`}
        >
          <StudioErrorBoundary resetKey={activeView} onResetToDashboard={() => navigateTo('dashboard')}>
          <Suspense fallback={<StudioViewFallback />}>
            <div key={activeView} className="animate-studio-enter">
            {activeView === 'dashboard' && (
              <DashboardView
                data={dashboard}
                isAuthenticated={Boolean(firebaseUser)}
                isLoading={loadingDashboard}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onNavigate={navigateTo}
                onNavigatePath={navigateToPath}
                onPlayTrack={handlePlayTrack}
                onOpenInEditor={handleOpenInEditor}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'tts' && (
              <TtsView
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                customVoices={dashboard?.customVoices ?? []}
                initialTemplate={selectedTemplate?.targetView === 'tts' ? selectedTemplate : null}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'odia' && (
              <OdiaStudioView
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                initialScript={
                  selectedTemplate?.targetView === 'odia' ? selectedTemplate.script : undefined
                }
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {REGIONAL_STUDIO_SET.has(activeView as RegionalLanguageStudioId) && (
              <RegionalStudioView
                studioId={activeView as RegionalLanguageStudioId}
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'music' ||
              activeView === 'indian_music' ||
              activeView === 'classical_music') && (
              <MusicView
                key={activeView}
                initialFocus={
                  activeView === 'classical_music'
                    ? 'classical'
                    : activeView === 'indian_music'
                      ? 'indian'
                      : 'all'
                }
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
              />
            )}

            {activeView === 'sfx' && (
              <SfxView
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'devotional' && (
              <DevotionalStudioView
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                initialScript={
                  selectedTemplate?.targetView === 'devotional'
                    ? selectedTemplate.script
                    : undefined
                }
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'voices' || activeView === 'voice_studio') && (
              <VoicesView
                key={activeView}
                initialSection={activeView === 'voice_studio' ? 'studio' : 'library'}
                isAuthenticated={Boolean(firebaseUser)}
                favoriteVoiceIds={dashboard?.favoriteVoiceIds ?? []}
                customVoices={dashboard?.customVoices ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onToggleFavoriteLocal={handleToggleFavoriteLocal}
                onCustomVoiceAdded={handleCustomVoiceAdded}
                onCustomVoiceDeleted={handleCustomVoiceDeleted}
                onPlayTrack={handlePlayTrack}
                onNavigate={navigateTo}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'editor' && (
              <EditorView
                isAuthenticated={Boolean(firebaseUser)}
                initialTrack={editorTrack}
                generations={dashboard?.recentGenerations ?? []}
                projects={dashboard?.recentProjects ?? []}
                onGenerationCreated={handleGenerationCreated}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'podcast_creator' ||
              activeView === 'audiobook_generator' ||
              activeView === 'youtube_voiceover' ||
              activeView === 'reels_audio') && (
              <CreativeStudioToolView
                toolId={activeView}
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'speech_enhancer' ||
              activeView === 'noise_remover' ||
              activeView === 'voice_changer' ||
              activeView === 'voice_isolator') && (
              <AudioDspToolView
                toolId={activeView}
                isAuthenticated={Boolean(firebaseUser)}
                generations={dashboard?.recentGenerations ?? []}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'audio_transcription' && (
              <TranscriptionView
                isAuthenticated={Boolean(firebaseUser)}
                generations={dashboard?.recentGenerations ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'audio_translator' || activeView === 'ai_dubbing') && (
              <TranslationDubbingView
                toolId={activeView}
                isAuthenticated={Boolean(firebaseUser)}
                generations={dashboard?.recentGenerations ?? []}
                projects={dashboard?.recentProjects ?? []}
                providerConnections={providerConnections}
                providerPreferences={providerPreferences}
                onOpenConnections={openConnections}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {(activeView === 'audio_merger' || activeView === 'audio_converter') && (
              <AudioUtilityView
                toolId={activeView}
                isAuthenticated={Boolean(firebaseUser)}
                generations={dashboard?.recentGenerations ?? []}
                onGenerationCreated={handleGenerationCreated}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'projects' && (
              <ProjectsView
                isAuthenticated={Boolean(firebaseUser)}
                projects={dashboard?.recentProjects ?? []}
                generations={dashboard?.recentGenerations ?? []}
                onProjectCreated={handleProjectCreated}
                onProjectUpdated={handleProjectUpdated}
                onProjectDeleted={handleProjectDeleted}
                onPlayTrack={handlePlayTrack}
                onOpenInEditor={handleOpenInEditor}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'favorites' && (
              <FavoritesView
                isAuthenticated={Boolean(firebaseUser)}
                favoriteVoiceIds={dashboard?.favoriteVoiceIds ?? []}
                customVoices={dashboard?.customVoices ?? []}
                onToggleFavoriteLocal={handleToggleFavoriteLocal}
                onPlayTrack={handlePlayTrack}
                onNavigate={navigateTo}
                onToast={addToast}
                onRequireAuth={handleSignIn}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                generations={dashboard?.recentGenerations ?? []}
                projects={dashboard?.recentProjects ?? []}
                onPlayTrack={handlePlayTrack}
                onOpenInEditor={handleOpenInEditor}
                onGenerationDeleted={handleGenerationDeleted}
                onGenerationUpdated={handleGenerationUpdated}
                onToast={addToast}
              />
            )}

            {activeView === 'discover' && <DiscoverView onNavigate={navigateTo} />}

            {activeView === 'creator' && (
              <CreatorTemplatesView onApplyTemplate={handleApplyTemplate} />
            )}

            {activeView === 'credits_usage' && (
              <CreditsUsageView
                dashboard={dashboard}
                isAuthenticated={Boolean(firebaseUser)}
                onNavigate={navigateTo}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'subscription' && (
              <SubscriptionView onNavigate={navigateTo} />
            )}

            {activeView === 'profile' && (
              <ProfileView
                dashboard={dashboard}
                isAuthenticated={Boolean(firebaseUser)}
                onNavigate={navigateTo}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'settings' && (
              <SettingsView
                isAuthenticated={Boolean(firebaseUser)}
                user={dashboard?.user ?? null}
                connectedProvidersCount={connectedProvidersCount}
                uiLocale={uiLocale}
                onChangeUiLocale={handleChangeUiLocale}
                onRefreshDashboard={loadBootstrap}
                onConnectionsUpdated={() => void loadBootstrap()}
                onToast={addToast}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'help_support' && <HelpSupportView onNavigate={navigateTo} />}

            {SEO_LANDING_SET.has(activeView as SeoLandingId) && (
              <SeoLandingView
                viewId={activeView as SeoLandingId}
                isAuthenticated={Boolean(firebaseUser)}
                onNavigatePath={navigateToPath}
                onNavigateView={navigateTo}
              />
            )}

            {(activeView === 'blog' || activeView === 'blog_post') && (
              <BlogView
                currentPath={currentPath}
                isAuthenticated={Boolean(firebaseUser)}
                onNavigatePath={navigateToPath}
                onNavigateView={navigateTo}
              />
            )}
            </div>
          </Suspense>
          </StudioErrorBoundary>
        </main>
      </div>

      <MiniPlayerBar
        track={miniTrack}
        isPlaying={miniPlaying}
        currentTime={miniTime}
        duration={miniDuration}
        volume={miniVolume}
        playbackSpeed={miniSpeed}
        desktopSidebarOpen={desktopSidebarOpen}
        onTogglePlay={() => {
          if (!miniBufferRef.current) return;
          if (miniPlaying) stopMiniPlayer();
          else startMiniAt(miniBufferRef.current, miniTime);
        }}
        onSeek={(sec) => {
          setMiniTime(sec);
          if (miniBufferRef.current && miniPlaying) {
            startMiniAt(miniBufferRef.current, sec);
          }
        }}
        onVolumeChange={(vol) => {
          setMiniVolume(vol);
          if (miniGainRef.current) miniGainRef.current.gain.value = vol;
        }}
        onSpeedChange={(sp) => {
          setMiniSpeed(sp);
          if (miniBufferRef.current && miniPlaying) {
            startMiniAt(miniBufferRef.current, miniTime, sp);
          }
        }}
        onOpenInEditor={handleOpenInEditor}
        onClose={() => {
          stopMiniPlayer();
          setMiniTrack(null);
        }}
      />

      <OfflineIndicator />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <AudioverseIntro />
    </div>
  );
}
