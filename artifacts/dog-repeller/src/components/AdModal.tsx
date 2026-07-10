import React, { useEffect, useState } from 'react';

interface Props {
  onComplete: () => void;
  /** RTL direction for layout */
  isRTL?: boolean;
  strings: {
    adWatchTitle: string;
    adWatchSubtitle: string;
    adSkip: string;
    adSkipIn: string;
  };
}

const TOTAL_SECONDS   = 4;
const SKIP_AFTER_SEC  = 3; // seconds the user must watch before skip is allowed

/**
 * Full-screen ad placeholder modal.
 * Counts down from TOTAL_SECONDS; skip button appears after SKIP_AFTER_SEC.
 * Replace the yellow placeholder with a real AdSense unit when ready.
 */
export default function AdModal({ onComplete, isRTL = false, strings }: Props) {
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) { clearInterval(id); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Trigger completion in its own effect so we never call onComplete()
  // inside a setState updater (avoids the React "update during render" warning).
  useEffect(() => {
    if (secondsLeft === 0) onComplete();
  }, [secondsLeft, onComplete]);

  // canSkip when elapsed seconds >= SKIP_AFTER_SEC, i.e. remaining <= 1
  const canSkip = secondsLeft <= (TOTAL_SECONDS - SKIP_AFTER_SEC);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

      {/* Sheet */}
      <div className="relative w-full max-w-[420px] bg-[#0d0d0d] border border-border rounded-t-[28px] p-6 shadow-2xl flex flex-col gap-4 animate-slide-up">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.15em] text-muted-foreground">
              {strings.adWatchTitle}
            </p>
            <p className="text-[11px] text-muted-foreground/60 font-medium mt-0.5">
              {strings.adWatchSubtitle}
            </p>
          </div>

          {/* Countdown ring */}
          <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
              <circle
                cx="20" cy="20" r="17" fill="none"
                stroke="rgb(255,183,3)" strokeWidth="3"
                strokeDasharray={`${2 * Math.PI * 17}`}
                strokeDashoffset={`${2 * Math.PI * 17 * (1 - secondsLeft / TOTAL_SECONDS)}`}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <span className="text-sm font-black text-foreground">{secondsLeft}</span>
          </div>
        </div>

        {/* ── Ad placeholder ──────────────────────────────────────────────
            Replace this <div> with your real AdSense <ins> tag.
            Recommended size for mobile: 320×100 (Mobile Banner) or
            320×50 (Mobile Leaderboard). ──────────────────────────────── */}
        <div
          className="w-full rounded-2xl flex items-center justify-center border-2 border-dashed border-primary/30"
          style={{ minHeight: 100, background: 'rgba(255,183,3,0.06)' }}
        >
          <div className="flex flex-col items-center gap-1 py-4 px-6 text-center">
            <span className="text-2xl">📢</span>
            <span className="text-xs font-black uppercase tracking-widest text-primary/80">
              Advertisement
            </span>
            <span className="text-[10px] text-muted-foreground/50 font-medium">
              AdSense banner (320 × 100)
            </span>
          </div>
        </div>

        {/* Skip button */}
        <button
          onClick={canSkip ? onComplete : undefined}
          disabled={!canSkip}
          className={`w-full py-3 rounded-2xl text-sm font-black uppercase tracking-widest transition-all duration-300
            ${canSkip
              ? 'bg-primary text-primary-foreground shadow-[0_0_16px_rgba(255,183,3,0.3)] active:scale-[0.97]'
              : 'bg-card border border-border text-muted-foreground/40 cursor-not-allowed'}`}
        >
          {canSkip
            ? strings.adSkip
            : `${strings.adSkipIn} ${secondsLeft - (TOTAL_SECONDS - SKIP_AFTER_SEC)}s`}
        </button>
      </div>
    </div>
  );
}
