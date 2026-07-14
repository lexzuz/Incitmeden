/**
 * Thin wrapper around localStorage that never throws.
 *
 * Direct `localStorage.getItem/setItem` calls can throw in private/incognito
 * browsing modes (notably older Safari) or when storage is full/disabled —
 * and since several read paths run during initial render (e.g. language
 * detection), an unguarded call there crashes the entire app on first load
 * instead of just silently falling back to a default.
 */
export const safeStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage unavailable (private mode, quota exceeded, disabled) — ignore.
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage unavailable — ignore.
    }
  },
};
