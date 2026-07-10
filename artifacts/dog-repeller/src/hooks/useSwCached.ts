import { useEffect, useState } from 'react';

export type SwCacheState = 'unsupported' | 'uncached' | 'cached';

/**
 * Returns whether core assets are cached and the app can load offline:
 *
 * - 'unsupported' : browser has no Service Worker API — caching never possible
 * - 'uncached'    : SW not yet active for this scope — first visit, still installing
 * - 'cached'      : an active SW exists; next load works offline
 *
 * Uses two signals so it works with `registerType: 'prompt'` where the SW
 * activates on first visit but doesn't claim the current page (no clientsClaim):
 *   1. registration.active  — SW is alive in this scope even if not controlling
 *   2. controllerchange     — SW took control (subsequent visits / skipWaiting)
 */
export function useSwCached(): SwCacheState {
  const [state, setState] = useState<SwCacheState>(() => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    if (navigator.serviceWorker.controller) return 'cached';
    return 'uncached';
  });

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let cancelled = false;

    // Check for an already-active registration (SW installed but not yet claiming)
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (cancelled) return;
      if (!reg) {
        // No SW registered for this scope at all (e.g. dev mode with SW disabled).
        // Treat as unsupported so the "saving for offline use…" banner never appears.
        setState('unsupported');
        return;
      }
      if (reg.active) {
        setState('cached');
        return;
      }
      // Watch for the installing/waiting SW to become active
      const sw = reg.installing ?? reg.waiting;
      if (sw) {
        const onStateChange = () => {
          if (sw.state === 'activated' && !cancelled) setState('cached');
        };
        sw.addEventListener('statechange', onStateChange);
      }
    });

    // SW took control of this page (e.g. next navigation after first install)
    const onControllerChange = () => {
      if (!cancelled) setState('cached');
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return state;
}
