import { useEffect, useState } from 'react';

export type SwCacheState = 'unsupported' | 'uncached' | 'cached';

// vite-plugin-pwa/workbox-precaching always names its precache
// "workbox-precache-v2-<scope>". Checking for actual entries (rather than
// just trusting the SW lifecycle state) catches the case where the SW
// activated but precaching silently produced zero cached files — e.g. a
// broken build where `globPatterns` matched nothing — which would otherwise
// report "cached" while the app has nothing usable offline.
//
// If the Cache Storage API itself is unavailable we can't verify either way
// (some older/embedded WebViews expose serviceWorker without caches) — in
// that case fall back to trusting the SW lifecycle state rather than
// reporting a false negative forever.
async function hasPopulatedPrecache(): Promise<boolean> {
  if (!('caches' in window)) return true;
  try {
    const keys = await caches.keys();
    // If the SW is active but Cache Storage is completely empty, the precache
    // definitely failed — report uncached rather than hiding the problem.
    if (keys.length === 0) return false;
    const precacheName = keys.find((k) => k.includes('workbox-precache'));
    if (!precacheName) return true;
    const cache = await caches.open(precacheName);
    const entries = await cache.keys();
    return entries.length > 0;
  } catch {
    return true;
  }
}

/**
 * Returns whether core assets are cached and the app can load offline:
 *
 * - 'unsupported' : browser has no Service Worker API — caching never possible
 * - 'uncached'    : SW not yet active for this scope, or active but with an
 *                   empty/missing precache — first visit, still installing,
 *                   or a broken build that never actually cached anything
 * - 'cached'      : an active SW exists AND the precache has real entries;
 *                   next load works offline
 *
 * Uses two signals so it works with `registerType: 'prompt'` where the SW
 * activates on first visit but doesn't claim the current page (no clientsClaim):
 *   1. registration.active  — SW is alive in this scope even if not controlling
 *   2. controllerchange     — SW took control (subsequent visits / skipWaiting)
 * ...plus a Cache Storage check so "active" isn't taken at face value.
 */
export function useSwCached(): SwCacheState {
  const [state, setState] = useState<SwCacheState>(() => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    // Start uncached even when controller is present: the controller being
    // active does not guarantee the precache is populated (e.g. a broken
    // build where workbox cached zero files). The useEffect below always runs
    // the async precache check and transitions to 'cached' only when verified.
    return 'uncached';
  });

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let cancelled = false;

    const confirmCached = async () => {
      const populated = await hasPopulatedPrecache();
      if (!cancelled) setState(populated ? 'cached' : 'uncached');
    };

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
        confirmCached();
        return;
      }
      // Watch for the installing/waiting SW to become active
      const sw = reg.installing ?? reg.waiting;
      if (sw) {
        const onStateChange = () => {
          if (sw.state === 'activated' && !cancelled) confirmCached();
        };
        sw.addEventListener('statechange', onStateChange);
      }
    });

    // SW took control of this page (e.g. next navigation after first install)
    const onControllerChange = () => { confirmCached(); };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return state;
}
