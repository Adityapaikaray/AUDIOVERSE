import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { decodeBase64Audio, getAudioContext } from './lib/audio-dsp';
import { getNavItemById, resolveViewFromPath } from './lib/navigation';
import { MiniPlayerBar, type ActiveAudioTrack } from './components/MiniPlayerBar';
import { SidebarDrawer } from './components/SidebarDrawer';
import { StudioHeader } from './components/StudioHeader';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { DashboardView } from './views/DashboardView';
import { TtsView } from './views/TtsView';
import { OdiaStudioView } from './views/OdiaStudioView';
import { RegionalStudioView, type RegionalLanguageStudioId } from './views/RegionalStudioView';
import { MusicView } from './views/MusicView';
import { SfxView } from './views/SfxView';
import { DevotionalStudioView } from './views/DevotionalStudioView';
import { CreatorTemplatesView } from './views/CreatorTemplatesView';
import { VoicesView } from './views/VoicesView';
import { EditorView } from './views/EditorView';
import { ProjectsView } from './views/ProjectsView';
import { HistoryView } from './views/HistoryView';
import { SettingsView } from './views/SettingsView';
import { CreativeStudioToolView } from './views/CreativeStudioToolView';
import { AudioDspToolView } from './views/AudioDspToolView';
import { TranscriptionView } from './views/TranscriptionView';
import { TranslationDubbingView } from './views/TranslationDubbingView';
import { AudioUtilityView } from './views/AudioUtilityView';
import {
  CreditsUsageView,
  DiscoverView,
  FavoritesView,
  HelpSupportView,
  ProfileView,
  SubscriptionView,
} from './views/LibraryAccountViews';
import type {
  CustomVoiceRecord,
  DashboardPayload,
  GenerationRecord,
  IndianAudioTemplate,
  NavViewId,
  ProjectRecord,
  UiLocale,
} from './types/studio';

const REGIONAL_STUDIO_SET = new Set<RegionalLanguageStudioId>([
  'hindi_studio',
  'bengali_studio',
  'tamil_studio',
  'telugu_studio',
  'punjabi_studio',
  'marathi_studio',
]);

export default function App() {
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
    if (typeof window !== 'undefined' && window.location.pathname !== navItem.path) {
      window.history.pushState({ view: nextView }, '', navItem.path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveView(resolveViewFromPath(window.location.pathname));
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
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load studio data.');
      setDashboard(json);
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoadingDashboard(false);
    }
  }, [addToast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void loadBootstrap();
      } else {
        setDashboard(null);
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

  const handleCreditsUpdated = (balance: number) => {
    setDashboard((prev) =>
      prev ? { ...prev, user: { ...prev.user, creditsBalance: balance } } : prev,
    );
  };

  const handleGenerationCreated = (gen: GenerationRecord) => {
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

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#252432] flex">
      <SidebarDrawer
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileNavOpen}
        activeView={activeView}
        uiLocale={uiLocale}
        creditsBalance={dashboard?.user.creditsBalance ?? null}
        planTier={dashboard?.user.planTier ?? 'FREE'}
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
          recentGenerations={dashboard?.recentGenerations ?? []}
          recentProjects={dashboard?.recentProjects ?? []}
          onToggleSidebar={handleToggleSidebar}
          onSelectView={navigateTo}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        {/* Active View Viewport */}
        <main
          className={`flex-1 px-4 sm:px-8 lg:px-10 py-8 max-w-7xl w-full mx-auto ${
            miniTrack ? 'pb-28' : ''
          }`}
        >
          <div key={activeView} className="animate-studio-enter">
            {activeView === 'dashboard' && (
              <DashboardView
                data={dashboard}
                isAuthenticated={Boolean(firebaseUser)}
                isLoading={loadingDashboard}
                onNavigate={navigateTo}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onToggleFavoriteLocal={handleToggleFavoriteLocal}
                onCustomVoiceAdded={handleCustomVoiceAdded}
                onCustomVoiceDeleted={handleCustomVoiceDeleted}
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
                onCreditsUpdated={handleCreditsUpdated}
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
              <SubscriptionView currentTier={dashboard?.user.planTier ?? 'FREE'} />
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
                transactions={dashboard?.transactions ?? []}
                uiLocale={uiLocale}
                onChangeUiLocale={handleChangeUiLocale}
                onRefreshDashboard={loadBootstrap}
                onToast={addToast}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'help_support' && <HelpSupportView onNavigate={navigateTo} />}
          </div>
        </main>
      </div>

      <MiniPlayerBar
        track={miniTrack}
        isPlaying={miniPlaying}
        currentTime={miniTime}
        duration={miniDuration}
        volume={miniVolume}
        playbackSpeed={miniSpeed}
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

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
