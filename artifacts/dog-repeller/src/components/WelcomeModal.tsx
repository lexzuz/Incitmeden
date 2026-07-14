import React, { useState, useEffect, useRef } from 'react';
import { safeStorage } from '../utils/safeStorage';

const STORAGE_KEY = 'hundstopp_welcomed';

export function hasSeenWelcome(): boolean {
  return safeStorage.getItem(STORAGE_KEY) === '1';
}

interface Step {
  emoji: string;
  title: string;
  body: string;
}

interface Props {
  onDone: () => void;
  isRTL?: boolean;
  steps: [Step, Step, Step];
  labelNext: string;
  labelStart: string;
  labelSkip: string;
}

export default function WelcomeModal({ onDone, isRTL = false, steps, labelNext, labelStart, labelSkip }: Props) {
  const [idx, setIdx] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  // Remember which element was focused before we opened
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Capture previous focus; restore on unmount
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;
    // Give the sheet time to animate in, then focus the primary button
    const tid = setTimeout(() => primaryBtnRef.current?.focus(), 80);
    return () => {
      clearTimeout(tid);
      previousFocusRef.current?.focus();
    };
  }, []);

  // Keyboard: Escape → close; Tab → trap focus inside dialog
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { finish(); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, [tabindex]:not([tabindex="-1"])'
        )
      ).filter(el => !el.hasAttribute('disabled'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    safeStorage.setItem(STORAGE_KEY, '1');
    onDone();
  };

  const advance = () => {
    if (idx < steps.length - 1) {
      setIdx(i => i + 1);
      // Re-focus primary button after step change
      setTimeout(() => primaryBtnRef.current?.focus(), 0);
    } else {
      finish();
    }
  };

  const step  = steps[idx];
  const isLast = idx === steps.length - 1;
  const titleId = 'welcome-modal-title';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/85 backdrop-blur-sm"
        onClick={finish}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-[420px] bg-[#0d0d0d] border border-border rounded-t-[28px] shadow-2xl animate-slide-up overflow-hidden"
      >
        {/* Top bar: progress dots + skip */}
        <div className="flex items-center justify-between px-5 pt-5 pb-2">
          <div className="flex gap-2" aria-hidden="true">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === idx
                    ? 'w-6 bg-primary'
                    : i < idx
                    ? 'w-1.5 bg-primary/40'
                    : 'w-1.5 bg-border'
                }`}
              />
            ))}
          </div>
          <button
            onClick={finish}
            className="text-[11px] font-semibold text-muted-foreground/50 hover:text-muted-foreground transition-colors py-1 px-2"
          >
            {labelSkip}
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-col items-center text-center px-7 py-6 gap-4">
          {/* Big emoji */}
          <div className="w-20 h-20 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center" aria-hidden="true">
            <span className="text-4xl leading-none select-none">{step.emoji}</span>
          </div>

          {/* Title — labelled by aria-labelledby */}
          <h2 id={titleId} className="text-xl font-black text-foreground leading-tight tracking-tight">
            {step.title}
          </h2>

          {/* Body */}
          <p className="text-sm text-muted-foreground leading-relaxed max-w-[300px]">
            {step.body}
          </p>
        </div>

        {/* Button */}
        <div className="px-5 pb-8">
          <button
            ref={primaryBtnRef}
            onClick={advance}
            className="w-full py-4 rounded-2xl bg-primary text-primary-foreground text-sm font-black uppercase tracking-widest shadow-[0_0_20px_rgba(255,183,3,0.25)] active:scale-[0.97] transition-transform"
          >
            {isLast ? labelStart : labelNext}
          </button>
        </div>
      </div>
    </div>
  );
}
