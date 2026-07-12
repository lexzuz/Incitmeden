import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface InstallPromptStrings {
  installPromptTitle: string;
  installPromptBody: string;
  installButton: string;
  installDismiss: string;
  iosInstallHint: string;
}

interface InstallPromptProps {
  strings: InstallPromptStrings;
  isRTL?: boolean;
  hasUsedRepeller?: boolean;
}

// Detect iOS (iPhone/iPad) — these can't use beforeinstallprompt
function isIOS(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream
  );
}

// Detect if already running as an installed PWA
function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Key to remember when the user dismissed the prompt
export const DISMISSED_KEY = 'hundstopp_install_dismissed';
// 30 days
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // seconds

function getCookieDismissed(): boolean {
  try {
    return document.cookie.split(';').some(
      c => c.trim().startsWith(DISMISSED_KEY + '=1')
    );
  } catch { return false; }
}

function setCookieDismissed(): void {
  try {
    document.cookie = `${DISMISSED_KEY}=1; max-age=${COOKIE_MAX_AGE}; path=/; SameSite=Strict`;
  } catch {}
}

export function isDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (raw) {
      const ts = Number(raw);
      if (Number.isFinite(ts) && ts > 1_000_000_000_000) {
        // Timestamp format — check 30-day expiry
        if (Date.now() - ts < THIRTY_DAYS_MS) return true;
        localStorage.removeItem(DISMISSED_KEY); // expired
        return getCookieDismissed();
      }
      // Legacy '1' value — migrate to timestamp so it expires 30 days from now
      if (raw === '1') {
        localStorage.setItem(DISMISSED_KEY, String(Date.now()));
        return true;
      }
    }
  } catch {}
  return getCookieDismissed();
}

export default function InstallPrompt({ strings, isRTL, hasUsedRepeller }: InstallPromptProps) {
  // The captured beforeinstallprompt event (Android/Chrome)
  const [deferredPrompt, setDeferredPrompt] = useState<Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  const [showIOSHint, setShowIOSHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => isDismissed());
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    // Already installed — don't show anything
    if (isStandalone()) {
      setInstalled(true);
      return;
    }

    // iOS: show the manual hint
    if (isIOS()) {
      setShowIOSHint(true);
      return;
    }

    // Android/Chrome: capture the install prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as typeof deferredPrompt);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // Hide banner once the app is installed
    const onInstalled = () => { setInstalled(true); setDeferredPrompt(null); };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(DISMISSED_KEY, String(Date.now())); } catch {}
    setCookieDismissed();
  };

  // Nothing to show
  if (installed || dismissed || !hasUsedRepeller) return null;
  if (!deferredPrompt && !showIOSHint) return null;

  return (
    <div
      className="w-full rounded-2xl border border-border bg-card/60 p-4 mb-4 flex flex-col gap-3"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
          {showIOSHint
            ? <Share className="w-4 h-4 text-primary" />
            : <Download className="w-4 h-4 text-primary" />
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black uppercase tracking-widest text-foreground leading-tight">
            {strings.installPromptTitle}
          </p>
          <p className="text-[11px] text-muted-foreground font-medium mt-0.5 leading-snug">
            {showIOSHint ? strings.iosInstallHint : strings.installPromptBody}
          </p>
        </div>
        <button
          onClick={handleDismiss}
          className="shrink-0 p-1 rounded-lg text-muted-foreground hover:text-foreground transition-colors active:scale-95"
          aria-label={strings.installDismiss}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Android: show install button */}
      {deferredPrompt && (
        <div className="flex gap-2">
          <button
            onClick={handleInstall}
            className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black uppercase tracking-widest shadow-[0_0_12px_rgba(255,183,3,0.2)] active:scale-95 transition-transform"
          >
            {strings.installButton}
          </button>
          <button
            onClick={handleDismiss}
            className="px-4 py-2.5 rounded-xl bg-card border border-border text-xs font-bold text-muted-foreground active:scale-95 transition-transform"
          >
            {strings.installDismiss}
          </button>
        </div>
      )}

      {/* iOS: just an X to dismiss — instruction text is enough */}
      {showIOSHint && !deferredPrompt && (
        <button
          onClick={handleDismiss}
          className="w-full py-2.5 rounded-xl bg-card border border-border text-xs font-bold text-muted-foreground active:scale-95 transition-transform"
        >
          {strings.installDismiss}
        </button>
      )}
    </div>
  );
}
