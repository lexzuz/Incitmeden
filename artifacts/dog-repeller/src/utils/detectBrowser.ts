/**
 * Detect the user's browser/OS combination from the User-Agent string.
 * Returns a stable profile string used to pick browser-specific instructions
 * (e.g. microphone permission steps).
 *
 * Ordered from most-specific to least-specific so the first match wins.
 */
export type BrowserProfile =
  | 'ios'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-opera'
  | 'android-uc'
  | 'android'
  | 'desktop-firefox'
  | 'desktop';

// Detect iOS (iPhone/iPad). Excludes IE11's iOS-mimicking desktop mode,
// which sets an iPhone-like UA but also exposes `window.MSStream`.
export function isIOS(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream
  );
}

export function detectBrowser(): BrowserProfile {
  const ua = navigator.userAgent;
  if (isIOS()) return 'ios';
  if (/android/i.test(ua)) {
    if (/samsungbrowser/i.test(ua))           return 'android-samsung';
    if (/firefox/i.test(ua))                  return 'android-firefox';
    if (/OPiOS|Opera Mini|OPR\//i.test(ua))   return 'android-opera';
    if (/UCBrowser|UCWEB/i.test(ua))          return 'android-uc';
    return 'android';
  }
  if (/firefox/i.test(ua)) return 'desktop-firefox';
  return 'desktop';
}
