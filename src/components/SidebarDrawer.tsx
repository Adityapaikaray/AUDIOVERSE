import { AudioLines, Sparkles, X } from 'lucide-react';
import { formatIndianNumber, NAV_LABELS } from '../lib/i18n';
import { NAV_GROUPS } from '../lib/navigation';
import type { NavViewId, PlanTier, UiLocale } from '../types/studio';

interface SidebarDrawerProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  activeView: NavViewId;
  uiLocale: UiLocale;
  creditsBalance: number | null;
  planTier: PlanTier;
  isAuthenticated: boolean;
  onSelectView: (view: NavViewId) => void;
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
  onSignIn: () => void;
}

export function SidebarDrawer({
  desktopOpen,
  mobileOpen,
  activeView,
  uiLocale,
  creditsBalance,
  planTier,
  isAuthenticated,
  onSelectView,
  onCloseDesktop,
  onCloseMobile,
  onSignIn,
}: SidebarDrawerProps) {
  const labels = NAV_LABELS[uiLocale] ?? NAV_LABELS.en;

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex flex-col h-full w-[280px] bg-white border-r border-[#ECECF1]">
      {/* Brand + Close Button */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#ECECF1] shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('dashboard');
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8175C9] rounded-lg"
        >
          <div className="w-8 h-8 rounded-xl bg-[#F0EDFA] border border-[#ECECF1] flex items-center justify-center shrink-0">
            <AudioLines className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
          </div>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#252432] whitespace-nowrap">
            AUDIOVERSE AI
          </span>
        </button>

        <button
          type="button"
          onClick={isMobile ? onCloseMobile : onCloseDesktop}
          aria-label="Close navigation sidebar"
          title="Close sidebar"
          className="w-8 h-8 rounded-lg text-[#777783] hover:text-[#252432] hover:bg-[#FAFAFC] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8175C9]"
        >
          <X className="w-4 h-4" strokeWidth={1.6} />
        </button>
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        className="flex-1 px-3 py-4 space-y-6 overflow-y-auto"
        aria-label="AUDIOVERSE AI studio navigation"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#777783]">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectView(item.id);
                    if (isMobile) onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all duration-150 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8175C9] ${
                    isActive
                      ? 'bg-[#F0EDFA] text-[#8175C9] font-medium'
                      : 'text-[#777783] hover:text-[#252432] hover:bg-[#FAFAFC] font-normal'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#8175C9]' : 'text-[#777783]'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{labels[item.id] ?? item.id}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Credits & Premium Upgrade Card */}
      <div className="p-4 border-t border-[#ECECF1] bg-[#FAFAFC] shrink-0">
        {isAuthenticated ? (
          <div className="rounded-xl bg-white border border-[#ECECF1] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#777783] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                Available Credits
              </span>
              <span className="font-mono-tabular font-semibold text-[#252432]">
                {formatIndianNumber(creditsBalance ?? 1000)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#777783]">
              <span>Current Plan</span>
              <span className="font-semibold text-[#B99A70]">{planTier}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectView('subscription');
                if (isMobile) onCloseMobile();
              }}
              className="w-full py-2 px-3 rounded-lg bg-[#F0EDFA] hover:bg-[#8175C9] text-[#8175C9] hover:text-white text-xs font-medium transition-colors"
            >
              {planTier === 'FREE' ? 'Explore Pro Plans (INR)' : 'Manage Subscription'}
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-white border border-[#ECECF1] p-3.5 space-y-2.5">
            <p className="text-xs font-medium text-[#252432]">Start with 1,000 Credits</p>
            <p className="text-[11px] text-[#777783] leading-relaxed">
              Sign in with Google to sync cloud projects, voices, and real Gemini synthesis.
            </p>
            <button
              type="button"
              onClick={() => {
                if (isMobile) onCloseMobile();
                onSignIn();
              }}
              className="w-full py-2 px-3 rounded-lg bg-[#8175C9] hover:bg-[#6E62B6] text-white text-xs font-medium transition-colors"
            >
              Sign in with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar (280px open -> 0px closed) */}
      <aside
        id="audioverse-sidebar"
        aria-hidden={!desktopOpen}
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
          desktopOpen ? 'w-[280px] opacity-100 translate-x-0' : 'w-0 opacity-0 -translate-x-4 pointer-events-none'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Full-Height Slide-In Drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-[#252432]/25 backdrop-blur-xs"
          onClick={onCloseMobile}
        />
        <aside
          className={`relative z-10 h-full w-[280px] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </aside>
      </div>
    </>
  );
}
