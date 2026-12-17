import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 rounded-xl bg-[#252432] text-white px-4 py-2.5 text-xs font-medium flex items-center gap-2.5 shadow-lg border border-white/10 max-w-md"
    >
      <WifiOff className="w-4 h-4 text-[#B99A70] shrink-0" strokeWidth={1.7} />
      <span>
        Offline Mode — Cached studio interface loaded. Cloud AI synthesis requires internet.
      </span>
    </div>
  );
}
