import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install AUDIOVERSE AI app"
        title="Install AUDIOVERSE AI app"
        className={`rounded-xl bg-[#F0EDFA] border border-[#B6A8E8]/60 hover:bg-[#8175C9] text-[#8175C9] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
          compact ? 'min-h-[40px] px-2.5' : 'w-full min-h-[44px] px-3.5 py-2.5'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install AUDIOVERSE AI on iOS"
          className={`rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            compact ? 'min-h-[40px] px-2.5' : 'w-full min-h-[44px] px-3.5 py-2.5'
          }`}
        >
          <Share className="w-3.5 h-3.5 text-[#8175C9] shrink-0" strokeWidth={1.6} />
          <span className={compact ? 'hidden sm:inline' : ''}>Install iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install on iPhone or iPad"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#252432]/30 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
                    iOS Home Screen App
                  </p>
                  <h3 className="text-base font-semibold text-[#252432] mt-0.5">
                    Install on iPhone or iPad
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close installation guide"
                  className="w-9 h-9 rounded-lg text-[#777783] hover:text-[#252432] hover:bg-[#FAFAFC] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-[#777783] space-y-2 leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <span className="font-semibold text-[#252432]">Share</span> button in Safari’s toolbar.
                </li>
                <li>
                  Scroll down and select <span className="font-semibold text-[#252432]">Add to Home Screen</span>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#8175C9] text-white text-xs font-medium"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
