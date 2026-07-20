import { useState, useCallback, useEffect, useRef } from 'react';
import { safeStorage } from '../utils/safeStorage';

export const PREMIUM_EXPIRY_KEY = 'hundstopp_premium_expiry';
export const AD_GRACE_KEY       = 'hundstopp_ad_grace';
export const AD_GRACE_MS        = 24 * 60 * 60 * 1000; // 24 hours
export const DEVICE_ID_KEY      = 'hundstopp_device_id';

// ---------------------------------------------------------------------------
// Device ID — stable UUID that links this browser to a Stripe payment.
// Generated once and persisted to localStorage.
// ---------------------------------------------------------------------------
function getOrCreateDeviceId(): string {
  const existing = safeStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  safeStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}

// ---------------------------------------------------------------------------
// Helpers — safe synchronous reads used as an optimistic local cache.
// The backend is the authoritative source of truth; localStorage is only a
// performance cache so the UI doesn't flash on every load.
// ---------------------------------------------------------------------------
export function readIsPremium(): boolean {
  const raw = safeStorage.getItem(PREMIUM_EXPIRY_KEY);
  if (!raw) return false;
  return Date.now() < Number(raw);
}

export function readIsWithinAdGrace(): boolean {
  const raw = safeStorage.getItem(AD_GRACE_KEY);
  if (!raw) return false;
  return Date.now() - Number(raw) < AD_GRACE_MS;
}

/** True when the user previously watched an ad but the 24 h grace has since expired. */
export function readAdGraceExpired(): boolean {
  const raw = safeStorage.getItem(AD_GRACE_KEY);
  if (!raw) return false;
  return Date.now() - Number(raw) >= AD_GRACE_MS;
}

function computeAdGraceSeconds(): number {
  const raw = safeStorage.getItem(AD_GRACE_KEY);
  if (!raw) return 0;
  const ms = AD_GRACE_MS - (Date.now() - Number(raw));
  return ms > 0 ? Math.ceil(ms / 1000) : 0;
}

// ---------------------------------------------------------------------------
// Backend verification
// ---------------------------------------------------------------------------
async function verifyPremiumWithBackend(deviceId: string): Promise<{
  isPremium: boolean;
  expiresAt: string | null;
}> {
  const res = await fetch(`/api/premium/status?deviceId=${encodeURIComponent(deviceId)}`);
  if (!res.ok) throw new Error(`Backend returned ${res.status}`);
  return res.json() as Promise<{ isPremium: boolean; expiresAt: string | null }>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function usePremium() {
  // Start from the local cache for instant UI — backend will correct if needed.
  const [isPremium, setIsPremium] = useState<boolean>(readIsPremium);
  const deviceId = useRef(getOrCreateDeviceId());

  // Verify against backend on mount and on tab-restore.
  // This is the only way premium can be set; localStorage is updated as cache.
  const verifyFromBackend = useCallback(async () => {
    try {
      const result = await verifyPremiumWithBackend(deviceId.current);
      setIsPremium(result.isPremium);
      if (result.isPremium && result.expiresAt) {
        // Keep local cache in sync so readIsPremium() stays accurate offline
        safeStorage.setItem(PREMIUM_EXPIRY_KEY, String(new Date(result.expiresAt).getTime()));
      } else if (!result.isPremium) {
        safeStorage.removeItem(PREMIUM_EXPIRY_KEY);
      }
      setDaysRemaining(computeDaysRemaining());
    } catch {
      // Network unavailable — fall back to local cache silently
    }
  }, []);

  useEffect(() => {
    verifyFromBackend();
    const onVisible = () => { if (document.visibilityState === 'visible') verifyFromBackend(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [verifyFromBackend]);

  // Check for ?payment=verified in URL — Stripe redirected back after payment.
  // We verify with the backend rather than trusting the URL parameter itself.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'verified') {
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      url.searchParams.delete('session_id');
      window.history.replaceState({}, '', url.toString());
      // Poll briefly — webhook may not have arrived yet
      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        try {
          const result = await verifyPremiumWithBackend(deviceId.current);
          if (result.isPremium) {
            clearInterval(poll);
            setIsPremium(true);
            if (result.expiresAt) {
              safeStorage.setItem(PREMIUM_EXPIRY_KEY, String(new Date(result.expiresAt).getTime()));
            }
            setDaysRemaining(computeDaysRemaining());
          }
        } catch {}
        if (attempts >= 10) clearInterval(poll); // give up after ~20 s
      }, 2_000);
      return () => clearInterval(poll);
    }
    return undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------------------
  // Ad grace countdown
  // ---------------------------------------------------------------------------
  const [adGraceSecondsLeft, setAdGraceSecondsLeft] = useState<number>(computeAdGraceSeconds);

  const refreshAdGrace = useCallback(() => {
    setAdGraceSecondsLeft(computeAdGraceSeconds());
  }, []);

  useEffect(() => {
    const tick = () => setAdGraceSecondsLeft(computeAdGraceSeconds());
    const id = setInterval(tick, 1_000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  // ---------------------------------------------------------------------------
  // Days remaining
  // ---------------------------------------------------------------------------
  function computeDaysRemaining(): number {
    const raw = safeStorage.getItem(PREMIUM_EXPIRY_KEY);
    if (!raw) return 0;
    const ms = Number(raw) - Date.now();
    return ms > 0 ? Math.ceil(ms / (24 * 60 * 60 * 1000)) : 0;
  }

  const [daysRemaining, setDaysRemaining] = useState<number>(computeDaysRemaining);

  useEffect(() => {
    const tick = () => setDaysRemaining(computeDaysRemaining());
    const id = setInterval(tick, 24 * 60 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  // ---------------------------------------------------------------------------
  // Checkout — calls backend to create a Stripe Checkout session, then
  // redirects the user. Returns an error string on failure.
  // ---------------------------------------------------------------------------
  const startCheckout = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: deviceId.current }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as any;
        return body.error ?? `Server error ${res.status}`;
      }
      const { url } = await res.json() as { url: string };
      window.location.href = url;
      return null;
    } catch {
      return 'Ingen nettverkstilkobling — prøv igjen';
    }
  }, []);

  return {
    isPremium,
    daysRemaining,
    startCheckout,
    adGraceSecondsLeft,
    refreshAdGrace,
  };
}
