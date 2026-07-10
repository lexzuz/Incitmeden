import { useState, useCallback, useEffect } from 'react';

export const PREMIUM_EXPIRY_KEY = 'hundstopp_premium_expiry';
export const AD_GRACE_KEY       = 'hundstopp_ad_grace';
export const AD_GRACE_MS        = 24 * 60 * 60 * 1000; // 24 hours
const TWO_YEARS_MS              = 2 * 365 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Helpers — safe synchronous reads used in lazy initialisers
// ---------------------------------------------------------------------------
export function readIsPremium(): boolean {
  try {
    const raw = localStorage.getItem(PREMIUM_EXPIRY_KEY);
    if (!raw) return false;
    return Date.now() < Number(raw);
  } catch { return false; }
}

export function readIsWithinAdGrace(): boolean {
  try {
    const raw = localStorage.getItem(AD_GRACE_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < AD_GRACE_MS;
  } catch { return false; }
}

/** True when the user previously watched an ad but the 24 h grace has since expired. */
export function readAdGraceExpired(): boolean {
  try {
    const raw = localStorage.getItem(AD_GRACE_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) >= AD_GRACE_MS;
  } catch { return false; }
}

function computeAdGraceSeconds(): number {
  try {
    const raw = localStorage.getItem(AD_GRACE_KEY);
    if (!raw) return 0;
    const ms = AD_GRACE_MS - (Date.now() - Number(raw));
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
  } catch { return 0; }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function usePremium() {
  const [isPremium, setIsPremium] = useState<boolean>(readIsPremium);

  const [adGraceSecondsLeft, setAdGraceSecondsLeft] = useState<number>(computeAdGraceSeconds);

  const refreshAdGrace = useCallback(() => {
    setAdGraceSecondsLeft(computeAdGraceSeconds());
  }, []);

  // Keep the countdown live: tick every second and on tab-restore.
  // Per-second updates give real-time MM:SS display without noticeable cost.
  useEffect(() => {
    const tick = () => setAdGraceSecondsLeft(computeAdGraceSeconds());
    const id = setInterval(tick, 1_000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  function computeDaysRemaining(): number {
    try {
      const raw = localStorage.getItem(PREMIUM_EXPIRY_KEY);
      if (!raw) return 0;
      const ms = Number(raw) - Date.now();
      return ms > 0 ? Math.ceil(ms / (24 * 60 * 60 * 1000)) : 0;
    } catch { return 0; }
  }

  const [daysRemaining, setDaysRemaining] = useState<number>(computeDaysRemaining);

  // Keep daysRemaining live — tick once a day and on tab-restore
  useEffect(() => {
    const tick = () => setDaysRemaining(computeDaysRemaining());
    const id = setInterval(tick, 24 * 60 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  const activatePremium = useCallback(() => {
    const expiry = Date.now() + TWO_YEARS_MS;
    try { localStorage.setItem(PREMIUM_EXPIRY_KEY, String(expiry)); } catch {}
    setIsPremium(true);
    setDaysRemaining(computeDaysRemaining());
  }, []);

  // Stripe Payment Link returns the user to ?payment=success
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      activatePremium();
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      window.history.replaceState({}, '', url.toString());
    }
  }, [activatePremium]);

  return { isPremium, daysRemaining, activatePremium, adGraceSecondsLeft, refreshAdGrace };
}
