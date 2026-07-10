import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

/**
 * Thin banner shown at the top of the screen when the device has no network.
 * It disappears automatically as soon as connectivity is restored.
 * The repeller itself continues to work fully offline.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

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
