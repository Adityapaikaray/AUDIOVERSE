import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  CreditCard,
  Gauge,
  KeyRound,
  LogIn,
  LogOut,
  MoreVertical,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { NAV_LABELS } from '../lib/i18n';
import { ALL_NAV_ITEMS, getNavItemById } from '../lib/navigation';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  GenerationRecord,
  NavViewId,
  ProjectRecord,
  ProviderConnectionSummary,
  UiLocale,
  UserProfile,
} from '../types/studio';

interface StudioHeaderProps {
  activeView: NavViewId;
  uiLocale: UiLocale;
  desktopSidebarOpen: boolean;
  mobileSidebarOpen: boolean;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  providerConnections: ProviderConnectionSummary[];
  recentGenerations: GenerationRecord[];
  recentProjects: ProjectRecord[];
  onToggleSidebar: () => void;
  onSelectView: (view: NavViewId) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function StudioHeader({
  activeView,
  uiLocale,
  desktopSidebarOpen,
  mobileSidebarOpen,
  firebaseUser,
  authReady,
  userProfile,
  providerConnections,
  recentGenerations,
  recentProjects,
  onToggleSidebar,
  onSelectView,
  onSignIn,
  onSignOut,
}: StudioHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifRead, setNotifRead] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const labels = NAV_LABELS[uiLocale] ?? NAV_LABELS.en;
  const activeNav = getNavItemById(activeView);
  const activeLabel = labels[activeView] ?? activeView;

  const connectedCount = providerConnections.filter((c) => c.connectionStatus === 'connected').length;
  const attentionCount = providerConnections.filter((c) => c.connectionStatus === 'attention').length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setSearchQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const filteredTools = ALL_NAV_ITEMS.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const label = (labels[item.id] ?? '').toLowerCase();
    return (
      label.includes(q) ||
      item.section.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.includes(q))
    );
  }).slice(0, 12);

  const notifications = [
    ...(userProfile
      ? [
          {
            id: 'byok-status',
            title:
              attentionCount > 0
                ? `${attentionCount} API connection needs attention`
                : connectedCount > 0
                  ? `${connectedCount} BYOK AI provider${connectedCount > 1 ? 's' : ''} connected`
                  : 'Connect an API key to start generating',
            detail:
              connectedCount > 0
                ? 'Routing exclusively through your personal encrypted API keys.'
                : 'Add OpenAI, Google Gemini, or ElevenLabs in AI Connections.',
            target: 'settings' as NavViewId,
          },
        ]
      : [
          {
            id: 'welcome-byok',
            title: 'Bring Your Own Key (BYOK) Studio Ready',
            detail: 'Sign in with Google and connect Gemini, OpenAI, or ElevenLabs keys.',
            target: 'settings' as NavViewId,
          },
        ]),
    ...recentGenerations.slice(0, 2).map((g) => ({
      id: `gen-${g.id}`,
      title: `Rendered "${g.title}"`,
      detail: `${g.type.toUpperCase()} · ${g.durationSec}s · ${g.language}`,
      target: 'history' as NavViewId,
    })),
    ...(recentProjects.length > 0
      ? [
          {
            id: 'projects-count',
            title: `${recentProjects.length} active project workspace${recentProjects.length > 1 ? 's' : ''}`,
            detail: 'Open My Projects to organize folders and clips.',
            target: 'projects' as NavViewId,
          },
        ]
      : []),
  ];

  const isSidebarExpanded =
    typeof window !== 'undefined' && window.innerWidth < 1024
      ? mobileSidebarOpen
      : desktopSidebarOpen;

  return (
    <>
      <header className="h-16 border-b border-[#ECECF1] bg-white/95 backdrop-blur-md sticky top-0 z-20 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div className="relative group/tooltip shrink-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-expanded={isSidebarExpanded}
              aria-controls="audioverse-sidebar"
              aria-label="Toggle navigation drawer"
              title="Toggle navigation menu"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-white border border-[#ECECF1] hover:bg-[#FAFAFC] hover:border-[#B6A8E8] text-[#252432] flex items-center justify-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8175C9]"
            >
              <MoreVertical
                className={`w-4 h-4 transition-transform duration-200 ${
                  desktopSidebarOpen ? 'text-[#8175C9]' : 'text-[#252432]'
                }`}
                strokeWidth={1.75}
              />
            </button>
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover/tooltip:opacity-100 transition-opacity duration-150 hidden md:block absolute left-0 top-11 z-40 px-2.5 py-1 rounded-lg bg-[#252432] text-white text-[11px] whitespace-nowrap"
            >
              Toggle navigation
            </span>
          </div>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0">
            <button
              type="button"
              onClick={() => onSelectView('dashboard')}
              className="font-semibold tracking-[-0.015em] text-[#252432] hover:text-[#8175C9] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              AUDIOVERSE AI
            </button>
            <span className="text-[#ECECF1] hidden md:inline">/</span>
            <span className="text-[#777783] hidden md:inline whitespace-nowrap">
              {activeNav.section}
            </span>
            <span className="text-[#ECECF1] hidden sm:inline">/</span>
            <span className="text-[#252432] font-medium truncate hidden sm:inline">
              {activeLabel}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search studio tools and library"
            title="Search tools (Ctrl+K)"
            className="h-11 sm:h-10 w-11 sm:w-auto sm:px-3 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs text-[#777783] hover:text-[#252432] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#777783]" strokeWidth={1.6} />
            <span className="hidden md:inline">Search studio</span>
            <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono-tabular bg-white border border-[#ECECF1] rounded text-[#777783]">
              ⌘K
            </kbd>
          </button>

          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Studio notifications"
              aria-expanded={notifOpen}
              title="Notifications"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-white border border-[#ECECF1] hover:bg-[#FAFAFC] hover:border-[#B6A8E8] text-[#252432] flex items-center justify-center relative transition-colors"
            >
              <Bell className="w-4 h-4 text-[#777783]" strokeWidth={1.6} />
              {!notifRead && notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8175C9] text-white text-[10px] font-mono-tabular font-medium flex items-center justify-center">
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[4.25rem] sm:top-auto sm:mt-2 sm:w-80 rounded-2xl bg-white border border-[#ECECF1] luxury-shadow p-4 z-40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#252432]">Studio Activity</span>
                  <button
                    type="button"
                    onClick={() => setNotifRead(true)}
                    className="text-[11px] font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" strokeWidth={1.75} />
                    <span>Mark read</span>
                  </button>
                </div>
                <div className="divide-y divide-[#ECECF1]">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectView(item.target);
                        setNotifOpen(false);
                        setNotifRead(true);
                      }}
                      className="w-full text-left py-2.5 first:pt-0 last:pb-0 hover:bg-[#FAFAFC] rounded-lg px-1.5 transition-colors"
                    >
                      <p className="text-xs font-medium text-[#252432]">{item.title}</p>
                      <p className="text-[11px] text-[#777783] mt-0.5">{item.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* BYOK Connection Indicator */}
          {firebaseUser && userProfile && (
            <button
              type="button"
              onClick={() => onSelectView('settings')}
              title="Manage your BYOK AI provider keys"
              className={`hidden sm:flex h-10 items-center gap-1.5 text-xs rounded-xl px-3 border transition-colors whitespace-nowrap ${
                attentionCount > 0
                  ? 'bg-[#FFFBEB] border-[#F5DFA6] text-[#9A6300] hover:border-[#E5C573]'
                  : connectedCount > 0
                    ? 'bg-[#F2FBF6] border-[#D4EFE2] text-[#1E7A4E] hover:border-[#9FD6B9]'
                    : 'bg-[#FAFAFC] border-[#ECECF1] text-[#252432] hover:border-[#8175C9]/50'
              }`}
            >
              {attentionCount > 0 ? (
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.7} />
              ) : connectedCount > 0 ? (
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.7} />
              ) : (
                <KeyRound className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.7} />
              )}
              <span className="font-medium">
                {attentionCount > 0
                  ? 'Key Attention'
                  : connectedCount > 0
                    ? `API Connected (${connectedCount})`
                    : 'Connect API Key'}
              </span>
            </button>
          )}

          {!authReady ? null : firebaseUser ? (
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
                aria-label="Account profile menu"
                className="h-11 sm:h-10 pl-2 pr-2.5 sm:pr-3 rounded-xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap"
              >
                <div className="w-6 h-6 rounded-lg bg-[#F0EDFA] text-[#8175C9] text-xs font-semibold flex items-center justify-center shrink-0">
                  {(firebaseUser.displayName || firebaseUser.email || 'A').charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:inline text-xs font-medium text-[#252432] max-w-[130px] truncate">
                  {firebaseUser.displayName || firebaseUser.email}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl bg-white border border-[#ECECF1] luxury-shadow p-2 z-40 space-y-1">
                  <div className="px-3 py-2 border-b border-[#ECECF1]">
                    <p className="text-xs font-semibold text-[#252432] truncate">
                      {firebaseUser.displayName || 'Creator'}
                    </p>
                    <p className="text-[11px] text-[#777783] truncate">{firebaseUser.email}</p>
                    <p className="sm:hidden text-[11px] text-[#8175C9] font-medium mt-1">
                      {connectedCount} BYOK key{connectedCount === 1 ? '' : 's'} connected
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('profile');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#252432] hover:bg-[#FAFAFC]"
                  >
                    <User className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('credits_usage');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#252432] hover:bg-[#FAFAFC]"
                  >
                    <Gauge className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
                    <span>API Usage</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('subscription');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#252432] hover:bg-[#FAFAFC]"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
                    <span>BYOK Architecture</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#252432] hover:bg-[#FAFAFC]"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
                    <span>AI Connections &amp; Settings</span>
                  </button>
                  <div className="pt-1 border-t border-[#ECECF1]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#C84655] hover:bg-[#FAFAFC]"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="h-11 sm:h-10 px-3 sm:px-4 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
          <div
            className="fixed inset-0 bg-[#252432]/25 backdrop-blur-xs"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white border border-[#ECECF1] luxury-shadow overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#ECECF1]">
              <Search className="w-4 h-4 text-[#8175C9]" strokeWidth={1.75} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to a studio, Indian language, or audio tool..."
                className="flex-1 text-sm text-[#252432] placeholder-[#777783]/70 focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1 text-[#777783] hover:text-[#252432]"
              >
                <X className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-[#ECECF1]">
              {filteredTools.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#777783]">
                  No studio pages matched "{searchQuery}".
                </p>
              ) : (
                filteredTools.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectView(item.id);
                        setSearchOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#FAFAFC] flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-[#F0EDFA] text-[#8175C9] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.6} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#252432] truncate">
                            {labels[item.id] ?? item.id}
                          </p>
                          <p className="text-xs text-[#777783] truncate">{item.description}</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[#777783] shrink-0">
                        {item.section}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
