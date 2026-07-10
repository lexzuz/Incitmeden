import { useEffect, useRef, useCallback } from 'react';

/**
 * Requests a Screen Wake Lock while `active` is true.
 * Automatically re-acquires the lock after the page becomes visible again
 * (e.g. user switches tabs and comes back), because the OS releases
 * wake locks on visibility change.
 *
 * Falls back silently on browsers that don't support the Wake Lock API.
 */
export function useWakeLock(active: boolean) {
  const lockRef = useRef<WakeLockSentinel | null>(null);

  const acquire = useCallback(async () => {
    if (!('wakeLock' in navigator)) return;
    if (lockRef.current && !lockRef.current.released) return;
    try {
      lockRef.current = await (navigator as any).wakeLock.request('screen');
    } catch {
      // Denied (battery saver, low power mode, etc.) — ignore silently
    }
  }, []);

  const release = useCallback(async () => {
    if (lockRef.current && !lockRef.current.released) {
      try {
        await lockRef.current.release();
      } catch {}
    }
    lockRef.current = null;
  }, []);

  // Acquire / release when `active` changes
  useEffect(() => {
    if (active) {
      acquire();
    } else {
      release();
    }
    return () => { release(); };
  }, [active, acquire, release]);

  // Re-acquire after the page becomes visible again (OS releases on hide)
  useEffect(() => {
    const onVisibility = () => {
      if (active && document.visibilityState === 'visible') {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [active, acquire]);
}
