import { useEffect, useState } from 'react';

/**
 * Detects whether the service worker has completed its install phase,
 * meaning the app shell is fully cached and can work offline.
 *
 * Returns:
 *  - isSupported: false when the browser has no SW support at all
 *  - isReady: true once a service worker is controlling this page
 *             (i.e. the cache has been populated on a previous visit)
 */
export function useSwCacheReady(): { isSupported: boolean; isReady: boolean } {
  const isSupported = 'serviceWorker' in navigator;

  const [isReady, setIsReady] = useState<boolean>(() => {
    if (!isSupported) return false;
    // If a SW is already controlling the page on load, the cache is ready.
    return navigator.serviceWorker.controller !== null;
  });

  useEffect(() => {
    if (!isSupported || isReady) return;

    // Listen for the moment a new SW takes control of this page.
    const handleControllerChange = () => {
      if (navigator.serviceWorker.controller !== null) {
        setIsReady(true);
      }
    };

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      handleControllerChange,
    );

    // Also poll the registration state in case the SW activates while we wait.
    let cancelled = false;
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (cancelled || !reg) return;

      const checkActive = () => {
        if (reg.active && navigator.serviceWorker.controller !== null) {
          setIsReady(true);
        }
      };

      checkActive();

      const sw = reg.installing ?? reg.waiting ?? reg.active;
      if (sw) {
        const onStateChange = () => {
          checkActive();
        };
        sw.addEventListener('statechange', onStateChange);
      }
    });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange,
      );
    };
  }, [isSupported, isReady]);

  return { isSupported, isReady };
}
