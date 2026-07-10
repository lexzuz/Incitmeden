import { WifiOff, AlertTriangle, Download } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useSwCached } from '@/hooks/useSwCached';

/**
 * Renders one of three banners based on connectivity + cache state:
 *
 * 1. Online, uncached  → blue "saving for offline use…"
 *    Disappears once the SW activates (usually within seconds of first load).
 *    Hidden entirely when SW is unsupported — no false promises.
 *
 * 2. Offline + cached  → yellow "no internet — repeller still works"
 *
 * 3. Offline + uncached/unsupported → orange "not cached — connect once to enable offline use"
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const cacheState = useSwCached();

  if (isOnline) {
    // Only show the "caching…" nudge when SW is supported but not yet ready
    if (cacheState === 'uncached') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-blue-600/90 text-white text-xs font-semibold py-1.5 px-4 backdrop-blur-sm"
        >
          <AlertTriangle size={13} strokeWidth={2.5} />
          <span>Stay online a moment — saving app for offline use…</span>
        </div>
      );
    }
    return null;
  }

  // Offline + cached
  if (cacheState === 'cached') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-yellow-500/90 text-yellow-950 text-xs font-semibold py-1.5 px-4 backdrop-blur-sm"
      >
        <WifiOff size={13} strokeWidth={2.5} />
        <span>No internet — repeller still works offline</span>
      </div>
    );
  }

  // Offline + uncached or unsupported — warn the user they need an online visit first
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-orange-600/95 text-white text-xs font-semibold py-2 px-4 backdrop-blur-sm"
    >
      <Download size={13} strokeWidth={2.5} className="shrink-0" />
      <span>
        App not saved for offline yet — connect to the internet once to enable
        offline use
      </span>
    </div>
  );
}
