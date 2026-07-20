import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useAudioRepeller, SoundMode } from '../hooks/useAudioRepeller';
import { useBarkDetector } from '../hooks/useBarkDetector';
import { useLanguage } from '../hooks/useLanguage';
import { useWakeLock } from '../hooks/useWakeLock';
import { usePremium, readIsPremium, readIsWithinAdGrace, readAdGraceExpired, AD_GRACE_KEY } from '../hooks/usePremium';
// Note: activatePremium removed — premium is now set only via server-verified webhook
import { LANG_META, type Lang } from '../i18n/translations';
import { detectBrowser } from '../utils/detectBrowser';
import AudioMeter from '../components/AudioMeter';
import AdModal from '../components/AdModal';
import InstallPrompt from '../components/InstallPrompt';
import WelcomeModal, { hasSeenWelcome } from '../components/WelcomeModal';
import { safeStorage } from '../utils/safeStorage';
import { Volume2, Activity, ShieldAlert, Radio, Waves, Globe, AlertCircle, Mic, Star, CheckCircle, X } from 'lucide-react';


const AUTO_DETECT_KEY = 'repeller_autodetect';
const MIC_DENIED_DISMISSED_KEY = 'repeller_mic_denied_dismissed';
const AD_GRACE_EXPIRED_DISMISSED_KEY = 'repeller_ad_grace_expired_dismissed';
const SENSITIVITY_KEY = 'repeller_sensitivity';

type Sensitivity = 'low' | 'medium' | 'high';

// threshold / spikeDelta per sensitivity level.
// low    — loud outdoor environments (delivery on a busy street, garage, market)
// medium — default, most everyday situations
// high   — phone loosely held or nearby, somewhat muffled mic
//
// "High" intentionally stays well above the default threshold so a weak
// ambient tap or voice fragment cannot trigger it. The primary job of this
// preset is to catch a bark that arrives at lower amplitude (muffled mic,
// distance), NOT to lower the bar for what counts as a bark.
const SENSITIVITY_PRESETS: Record<Sensitivity, { threshold: number; spikeDelta: number }> = {
  low:    { threshold: 85, spikeDelta: 55 },
  medium: { threshold: 65, spikeDelta: 42 },
  high:   { threshold: 50, spikeDelta: 30 },
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/** Read a dismissal key that stores a Unix-ms timestamp. Returns false if missing or expired. */
function readDismissed(key: string, expiryMs: number = THIRTY_DAYS_MS): boolean {
  const raw = safeStorage.getItem(key);
  if (!raw) return false;
  // Legacy boolean value — migrate to timestamp so it expires 30 days from now
  if (raw === 'true') {
    safeStorage.setItem(key, String(Date.now()));
    return true;
  }
  const ts = Number(raw);
  if (!Number.isFinite(ts)) return false;
  if (Date.now() - ts < expiryMs) return true;
  safeStorage.removeItem(key); // expired
  return false;
}

/** Write a dismissal timestamp for the given key. */
function writeDismissed(key: string): void {
  safeStorage.setItem(key, String(Date.now()));
}
const LANGS = Object.keys(LANG_META) as Lang[];

export default function Home() {
  const { lang, setLang, t, isRTL } = useLanguage();
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [showWelcome, setShowWelcome] = useState(() => !hasSeenWelcome());

  const { isPremium, daysRemaining, adGraceSecondsLeft, refreshAdGrace, startCheckout } = usePremium();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError]     = useState<string | null>(null);

  const handleCheckout = useCallback(async () => {
    setCheckoutLoading(true);
    setCheckoutError(null);
    const err = await startCheckout();
    if (err) { setCheckoutError(err); setCheckoutLoading(false); }
    // On success, startCheckout() redirects — no need to update state
  }, [startCheckout]);
  const [hasUsedRepeller, setHasUsedRepeller] = useState(false);
  const langPickerRef = useRef<HTMLDivElement>(null);

  const [sensitivity, setSensitivity] = useState<Sensitivity>(() => {
    const saved = safeStorage.getItem(SENSITIVITY_KEY);
    return (saved === 'low' || saved === 'medium' || saved === 'high') ? saved : 'medium';
  });
  const { threshold: detThreshold, spikeDelta: detSpikeDelta } = SENSITIVITY_PRESETS[sensitivity];

  const handleSensitivity = (s: Sensitivity) => {
    setSensitivity(s);
    safeStorage.setItem(SENSITIVITY_KEY, s);
  };

  // Close language picker on Escape or click-outside
  useEffect(() => {
    if (!showLangPicker) return;
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowLangPicker(false); };
    const handleClick = (e: MouseEvent) => {
      if (langPickerRef.current && !langPickerRef.current.contains(e.target as Node)) {
        setShowLangPicker(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [showLangPicker]);
  // Delay install nudge 4 s after first active use so it doesn't pop up instantly
  const [showInstallNudge, setShowInstallNudge] = useState(false);
  useEffect(() => {
    if (!hasUsedRepeller) return;
    const tid = setTimeout(() => setShowInstallNudge(true), 4000);
    return () => clearTimeout(tid);
  }, [hasUsedRepeller]);

  const {
    isActive, frequency, volume, mode,
    setFrequency, setVolume, setMode,
    toggleSound, stopSound, startEmitting, primeAudioContext,
    analyserRef,
  } = useAudioRepeller();

  // Auto-detect must always repel with ultrasound, even when Wildlife mode is
  // selected for manual use — this app's primary purpose is dogs, so a bark
  // should never trigger the bee-swarm sound. Remember the last continuous/
  // pulse choice so the override respects the user's preferred ultrasonic style.
  const lastUltrasonicModeRef = useRef<SoundMode>(mode !== 'wildlife' ? mode : 'continuous');
  useEffect(() => {
    if (mode !== 'wildlife') lastUltrasonicModeRef.current = mode;
  }, [mode]);

  const handleBarkDetected = useCallback(() => {
    startEmitting(mode === 'wildlife' ? lastUltrasonicModeRef.current : undefined);
  }, [startEmitting, mode]);
  const handleSilence      = useCallback(() => { stopSound(); },    [stopSound]);

  const { state: detectorState, micLevel, startListening, stopListening } =
    useBarkDetector({
      onBarkDetected: handleBarkDetected,
      onSilence: handleSilence,
      threshold: detThreshold,
      spikeDelta: detSpikeDelta,
    });

  // 'reconnecting' is included so the toggle stays visually ON during a
  // mid-session mic re-acquisition (e.g. after an incoming call). Without it
  // the UI briefly shows the detector as off, which can trigger a new
  // startListening call from the handler while reacquire is still in flight.
  const isAutoOn = detectorState === 'listening' || detectorState === 'detected'
    || detectorState === 'requesting' || detectorState === 'reconnecting';
  // Toggle looks "on" when actually active OR when a preference is saved but awaiting mic gesture
  // (browsers require a user gesture before granting mic access)

  // ---------------------------------------------------------------------------
  // pendingAutoActivation — show "tap to reactivate mic" banner on load.
  //   Premium: restored if AUTO_DETECT_KEY === 'true'
  //   Free:    restored only within 24 h of last ad view (AD_GRACE_KEY)
  // Both reads are synchronous, so lazy init is safe.
  // ---------------------------------------------------------------------------
  const [pendingAutoActivation, setPendingAutoActivation] = useState<boolean>(() => {
    if (readIsPremium()) {
      return safeStorage.getItem(AUTO_DETECT_KEY) === 'true';
    }
    return readIsWithinAdGrace();
  });

  // True when the user previously watched an ad but the grace window has since expired.
  // Cleared once they watch a new ad.
  const [adGraceExpiredHint, setAdGraceExpiredHint] = useState<boolean>(
    () => !readIsPremium() && readAdGraceExpired()
  );

  // "Not now" on the expired-grace notice resets after 24 h — same window as
  // the grace itself — so the user always sees it the next day if still free.
  const [adGraceExpiredDismissed, setAdGraceExpiredDismissed] = useState<boolean>(
    () => readDismissed(AD_GRACE_EXPIRED_DISMISSED_KEY, TWENTY_FOUR_HOURS_MS)
  );

  const handleDismissAdGraceExpired = useCallback(() => {
    setAdGraceExpiredDismissed(true);
    writeDismissed(AD_GRACE_EXPIRED_DISMISSED_KEY);
  }, []);

  const [showAdModal, setShowAdModal] = useState(false);

  // Mic-denied dismissal is permanent — no 30-day reset.
  // The user consciously chose not to use auto-detect; we respect that.
  // The banner reappears naturally if mic access is granted (detectorState changes).
  const [micDeniedDismissed, setMicDeniedDismissed] = useState<boolean>(() => {
    return safeStorage.getItem(MIC_DENIED_DISMISSED_KEY) === 'true';
  });

  const handleDismissMicDenied = useCallback(() => {
    setMicDeniedDismissed(true);
    safeStorage.setItem(MIC_DENIED_DISMISSED_KEY, 'true');
  }, []);

  const handleUndismissMicDenied = useCallback(() => {
    setMicDeniedDismissed(false);
    safeStorage.removeItem(MIC_DENIED_DISMISSED_KEY);
  }, []);

  // Auto-clear the mic-denied dismissal whenever the user actually grants access —
  // so the tip reappears if they later deny again.
  useEffect(() => {
    if (detectorState === 'listening' || detectorState === 'detected') {
      setMicDeniedDismissed(false);
      safeStorage.removeItem(MIC_DENIED_DISMISSED_KEY);
    }
  }, [detectorState]);

  useWakeLock(isActive || isAutoOn);

  // ── Mic-too-weak detection ──────────────────────────────────────────────
  // If the bark-band signal has been essentially silent for 15 s while the
  // detector is listening, the phone is likely face-down or the mic is
  // covered by a pocket/glove. Show a brief warning so the user knows to
  // reposition the phone.
  const lastStrongSignalRef = useRef<number>(Date.now());
  const [micTooWeak, setMicTooWeak] = useState(false);
  useEffect(() => {
    if (!isAutoOn) { setMicTooWeak(false); return; }
    if (micLevel > 0.02) {
      lastStrongSignalRef.current = Date.now();
      if (micTooWeak) setMicTooWeak(false);
    } else if (Date.now() - lastStrongSignalRef.current > 15_000) {
      setMicTooWeak(true);
    }
  }, [micLevel, isAutoOn, micTooWeak]);

  // Only premium users get persistent auto-detect saved to localStorage.
  const saveAutoDetectPref = useCallback((on: boolean) => {
    if (!isPremium) return;
    safeStorage.setItem(AUTO_DETECT_KEY, String(on));
  }, [isPremium]);

  // ---------------------------------------------------------------------------
  // Auto-detect toggle
  // ---------------------------------------------------------------------------
  const handleAutoToggle = useCallback(() => {
    if (isAutoOn) {
      stopListening();
      stopSound();
      saveAutoDetectPref(false);
      return;
    }

    if (isPremium) {
      // Premium: start directly, persist preference
      setPendingAutoActivation(false);
      saveAutoDetectPref(true);
      primeAudioContext();
      startListening();
      setHasUsedRepeller(true);
    } else {
      // Free: check 24 h grace since last ad view
      if (readIsWithinAdGrace()) {
        setPendingAutoActivation(false);
        primeAudioContext();
        startListening();
        setHasUsedRepeller(true);
      } else {
        // Must watch ad first
        setShowAdModal(true);
      }
    }
  }, [isAutoOn, isPremium, stopListening, stopSound, saveAutoDetectPref, primeAudioContext, startListening]);

  // Called when ad timer ends or user taps Skip
  const handleAdComplete = useCallback(() => {
    setShowAdModal(false);
    safeStorage.setItem(AD_GRACE_KEY, String(Date.now()));
    safeStorage.removeItem(AD_GRACE_EXPIRED_DISMISSED_KEY);
    refreshAdGrace();
    setAdGraceExpiredHint(false);
    setAdGraceExpiredDismissed(false);
    primeAudioContext();
    startListening();
    setHasUsedRepeller(true);
  }, [primeAudioContext, startListening, refreshAdGrace]);

  // "Tap to activate mic" banner (restored from last session)
  const handleActivateMic = useCallback(() => {
    setPendingAutoActivation(false);
    saveAutoDetectPref(true);
    primeAudioContext();
    startListening();
    setHasUsedRepeller(true);
  }, [saveAutoDetectPref, primeAudioContext, startListening]);

  const handleDismissPending = useCallback(() => {
    setPendingAutoActivation(false);
    saveAutoDetectPref(false);
  }, [saveAutoDetectPref]);

  // Big button: only toggles sound, bark detector keeps listening
  const handleMainButton = useCallback(() => {
    toggleSound();
    setHasUsedRepeller(true);
  }, [toggleSound]);

  const autoStatusText = () => {
    if (pendingAutoActivation && !isAutoOn) return t.activateMicButton;
    switch (detectorState) {
      case 'requesting':   return t.requesting;
      case 'reconnecting': return t.micReconnecting;
      case 'listening':    return t.listening;
      case 'detected':     return t.barkDetected;
      case 'denied':       return t.permissionDenied;
      default:             return t.autoModeHint;
    }
  };

  return (
    <div
      className="min-h-[100dvh] w-full bg-[#050505] flex justify-center selection:bg-primary/20 font-sans"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="w-full min-h-[100dvh] max-w-[420px] bg-background flex flex-col items-center px-6 py-10 shadow-[0_0_80px_rgba(0,0,0,0.8)] relative overflow-hidden">

        {/* Language picker — click-outside and Escape close it */}
        <div ref={langPickerRef} className="absolute top-4 right-4 z-20" style={isRTL ? { right: 'auto', left: '1rem' } : {}}>
          <button
            onClick={() => setShowLangPicker(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border text-xs font-bold text-muted-foreground hover:border-primary/40 transition-all"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{LANG_META[lang].flag}</span>
            <span>{LANG_META[lang].label}</span>
          </button>
          {showLangPicker && (
            <div className="absolute top-10 right-0 bg-card border border-border rounded-2xl shadow-2xl z-30 p-2 min-w-[160px]"
              style={isRTL ? { right: 'auto', left: 0 } : {}}>
              {LANGS.map(l => (
                <button key={l} onClick={() => { setLang(l); setShowLangPicker(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all text-left
                    ${lang === l ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-card/80'}`}>
                  <span>{LANG_META[l].flag}</span>
                  <span>{LANG_META[l].label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Header */}
        <div className="text-center mt-6 w-full flex flex-col items-center">
          <ShieldAlert className="w-10 h-10 text-primary mb-3" strokeWidth={1.5} />
          <h1 className="text-4xl font-black tracking-tighter uppercase text-foreground mb-1">incitmeden</h1>
          <p className="text-muted-foreground text-xs font-bold tracking-[0.15em] uppercase text-center px-4">
            {t.subtitle}
          </p>
        </div>

        {/* Pending mic-activation banner */}
        {pendingAutoActivation && !isAutoOn && (
          <div className="w-full mt-4 rounded-2xl border border-primary/50 bg-primary/10 p-4 flex flex-col gap-3 shadow-[0_0_20px_rgba(255,183,3,0.12)]">
            <div className="flex items-start gap-3">
              <Mic className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <p className="text-sm font-bold text-foreground leading-snug">
                {t.activateMicPrompt}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={handleActivateMic}
                className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black uppercase tracking-widest shadow-[0_0_12px_rgba(255,183,3,0.3)] active:scale-95 transition-transform">
                {t.activateMicButton}
              </button>
              <button onClick={handleDismissPending}
                className="px-4 py-2.5 rounded-xl bg-card border border-border text-xs font-bold text-muted-foreground active:scale-95 transition-transform">
                {t.activateMicDismiss}
              </button>
            </div>
          </div>
        )}

        {/* Main button */}
        <div className="flex-1 flex flex-col items-center justify-center w-full">
          <div className="relative flex items-center justify-center">
            {isActive && (
              <>
                <div className={`sonar-ring ${mode === 'pulse' ? 'sonar-ring-pulse-1' : 'sonar-ring-1'}`} />
                <div className={`sonar-ring ${mode === 'pulse' ? 'sonar-ring-pulse-2' : 'sonar-ring-2'}`} />
              </>
            )}
            <button
              onClick={handleMainButton}
              className={`relative z-10 w-64 h-64 rounded-full flex items-center justify-center
                transition-all duration-300 ease-in-out focus:outline-none
                ${isActive
                  ? `bg-primary text-primary-foreground ${mode === 'pulse' ? 'animate-btn-pulse-fast' : 'animate-btn-pulse'} shadow-[0_0_50px_rgba(255,183,3,0.3)]`
                  : 'bg-card text-foreground hover:bg-card/90 shadow-2xl border border-border'}`}
              aria-label={isActive ? t.ariaStop : t.ariaStart}
            >
              <div className="flex flex-col items-center gap-3">
                <Activity
                  className={`w-20 h-20 transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-40 text-muted-foreground'}`}
                  strokeWidth={isActive ? 3 : 2}
                />
                <span className={`text-4xl font-black uppercase tracking-widest ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                  {isActive ? t.on : t.off}
                </span>
              </div>
            </button>
          </div>

          <div className="mt-8 flex flex-col items-center gap-1">
            <AudioMeter analyserRef={analyserRef} isActive={isActive} />
            <span className={`text-lg font-bold tracking-wide transition-colors duration-300 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              {isActive
                ? mode === 'wildlife' ? t.wildlifeActive
                  : `${mode === 'pulse' ? t.pulsing : t.sending}: ${(frequency / 1000).toFixed(1)} kHz`
                : t.inactive}
            </span>
          </div>
        </div>

        {/* AUTO-DETECT CARD */}
        <div className={`w-full rounded-[24px] border p-5 mb-4 transition-all duration-300
          ${detectorState === 'detected'
            ? 'bg-primary/10 border-primary shadow-[0_0_20px_rgba(255,183,3,0.15)]'
            : isAutoOn || pendingAutoActivation
              ? 'bg-card/70 border-primary/40'
              : 'bg-card/40 border-border'}`}>

          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-black uppercase tracking-widest text-foreground">
                {t.autoMode}
              </span>
              <span className={`text-xs font-medium transition-colors duration-200
                ${detectorState === 'detected' ? 'text-primary' :
                  detectorState === 'denied' ? 'text-red-400' :
                  detectorState === 'reconnecting' ? 'text-amber-400' :
                  isAutoOn ? 'text-primary/70' :
                  pendingAutoActivation ? 'text-primary/50' : 'text-muted-foreground'}`}>
                {autoStatusText()}
              </span>
            </div>

            <button
              onClick={handleAutoToggle}
              disabled={detectorState === 'requesting'}
              className={`relative w-14 h-7 rounded-full transition-all duration-300 focus:outline-none
                ${isAutoOn || pendingAutoActivation ? 'bg-primary' : 'bg-border'}
                ${detectorState === 'requesting' ? 'opacity-60' : ''}
                ${pendingAutoActivation && !isAutoOn ? 'opacity-80' : ''}`}
              aria-label={t.autoMode}
            >
              <span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-all duration-300
                ${isAutoOn || pendingAutoActivation ? 'left-[calc(100%-1.625rem)]' : 'left-0.5'}`} />
            </button>
          </div>

          {isAutoOn && (
            <div className="mt-4 flex items-end justify-center gap-[3px] h-8">
              {Array.from({ length: 16 }).map((_, i) => {
                const center = 1 - Math.abs((i / 15) - 0.5) * 0.5;
                const active = micLevel * center > (i / 16) * 0.4;
                return (
                  <div key={i} className="w-[5px] rounded-full transition-all duration-75"
                    style={{
                      height: `${Math.max(4, micLevel * center * 32)}px`,
                      backgroundColor: detectorState === 'detected'
                        ? 'rgb(255,183,3)'
                        : active ? 'rgba(255,183,3,0.7)' : 'rgba(255,255,255,0.15)',
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* Ad grace countdown — live MM:SS display */}
          {!isPremium && adGraceSecondsLeft > 0 && detectorState !== 'denied' && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-primary/60 font-medium tabular-nums">
              <span>⏱</span>
              <span>
                {t.adGraceRemaining}{' '}
                {adGraceSecondsLeft >= 3600
                  ? `${Math.floor(adGraceSecondsLeft / 3600)}h ${Math.floor((adGraceSecondsLeft % 3600) / 60)}m`
                  : `${Math.floor(adGraceSecondsLeft / 60)}:${String(adGraceSecondsLeft % 60).padStart(2, '0')}`}
              </span>
            </div>
          )}

          {/* Expired grace — prompt to watch a new ad */}
          {!isPremium && adGraceExpiredHint && !adGraceExpiredDismissed && !isAutoOn && detectorState !== 'denied' && (
            <div className="mt-3 rounded-xl bg-card border border-border p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] text-muted-foreground leading-relaxed flex-1">
                  {t.adGraceExpiredNote}
                </p>
                <button
                  onClick={handleDismissAdGraceExpired}
                  className="p-1 rounded-lg text-muted-foreground/50 hover:text-muted-foreground hover:bg-card/60 transition-all active:scale-95 shrink-0"
                  aria-label={t.adGraceExpiredDismiss}
                  title={t.adGraceExpiredDismiss}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={() => setShowAdModal(true)}
                className="w-full py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase tracking-widest shadow-[0_0_12px_rgba(255,183,3,0.25)] active:scale-95 transition-transform"
              >
                {t.adWatchTitle}
              </button>
            </div>
          )}

          {/* Mic denied — step-by-step help */}
          {detectorState === 'denied' && !micDeniedDismissed && (
            <div className="mt-3 rounded-xl bg-red-500/10 border border-red-500/20 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span className="text-xs font-bold text-red-400">{t.micDeniedTitle}</span>
                </div>
                <button
                  onClick={handleDismissMicDenied}
                  className="p-1 rounded-lg text-muted-foreground/50 hover:text-muted-foreground hover:bg-card/60 transition-all active:scale-95"
                  aria-label={t.micDeniedDismiss}
                  title={t.micDeniedDismiss}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground/80 leading-relaxed">
                {(() => {
                  switch (detectBrowser()) {
                    case 'ios':             return t.micDeniedIOS;
                    case 'android-samsung': return t.micDeniedAndroidSamsung;
                    case 'android-firefox': return t.micDeniedAndroidFirefox;
                    case 'android-opera':   return t.micDeniedAndroidOpera;
                    case 'android-uc':      return t.micDeniedAndroidUC;
                    case 'android':         return t.micDeniedAndroid;
                    case 'desktop-firefox': return t.micDeniedDesktopFirefox;
                    default:                return t.micDeniedDesktop;
                  }
                })()}
              </p>
              <button
                onClick={startListening}
                className="w-full py-2 rounded-lg bg-card border border-border text-xs font-bold text-muted-foreground active:scale-95 transition-transform"
              >
                {t.micDeniedRetry}
              </button>
            </div>
          )}

          {/* Mic too weak — phone likely face-down or mic covered */}
          {micTooWeak && isAutoOn && detectorState === 'listening' && (
            <div className="mt-3 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 flex items-start gap-2">
              <span className="text-amber-400 text-sm leading-none mt-0.5">📵</span>
              <p className="text-[11px] text-amber-300/90 leading-relaxed font-medium">
                {t.micTooWeak}
              </p>
            </div>
          )}

          {/* Mic denied — offer to restore the tip after the user dismissed it */}
          {detectorState === 'denied' && micDeniedDismissed && (
            <button
              onClick={handleUndismissMicDenied}
              className="mt-2 text-[11px] text-muted-foreground/40 hover:text-muted-foreground/70 underline underline-offset-2 transition-colors"
            >
              {t.micDeniedShowAgain}
            </button>
          )}
        </div>

        {/* PREMIUM CARD */}
        {isPremium ? (
          /* Premium badge */
          <div className="w-full rounded-[20px] border border-primary/30 bg-primary/5 px-5 py-3 mb-4 flex items-center gap-3">
            <CheckCircle className="w-4 h-4 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-xs font-black uppercase tracking-widest text-primary">
                {t.premiumActive}
              </span>
              {daysRemaining > 0 && (
                <span className="text-[10px] text-muted-foreground font-medium ms-2">
                  · {daysRemaining} {t.premiumDaysLeft}
                </span>
              )}
            </div>
          </div>
        ) : (
          /* Upgrade card */
          <div className="w-full rounded-[20px] border border-border bg-card/40 px-5 py-4 mb-4 flex items-center gap-4">
            <Star className="w-5 h-5 text-primary shrink-0" strokeWidth={1.5} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black uppercase tracking-widest text-foreground leading-tight">
                {t.premiumTitle}
              </p>
              <p className="text-[11px] text-muted-foreground font-medium mt-0.5 leading-snug">
                {t.premiumBenefit}
              </p>
              <p className="text-[10px] text-muted-foreground/60 font-bold mt-0.5">
                {t.premiumPrice}
              </p>
            </div>
            <button
              onClick={handleCheckout}
              disabled={checkoutLoading}
              className="shrink-0 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider shadow-[0_0_12px_rgba(255,183,3,0.2)] active:scale-95 transition-transform disabled:opacity-60"
            >
              {checkoutLoading ? '…' : t.premiumUpgrade}
            </button>
            {checkoutError && (
              <p className="w-full text-[10px] text-destructive font-medium mt-1">{checkoutError}</p>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="w-full space-y-6 bg-card/50 backdrop-blur-sm p-6 rounded-[24px] border border-border mb-6">

          {/* Sensitivity */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">{t.sensitivity}</label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as Sensitivity[]).map((s) => (
                <button key={s} onClick={() => handleSensitivity(s)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 border
                    ${sensitivity === s
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_10px_rgba(255,183,3,0.2)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}>
                  {s === 'low' ? t.sensitivityLow : s === 'medium' ? t.sensitivityMedium : t.sensitivityHigh}
                </button>
              ))}
            </div>
          </div>

          {/* Mode */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">{t.mode}</label>
            <div className="grid grid-cols-2 gap-2">
              {(['continuous', 'pulse'] as SoundMode[]).map((m) => (
                <button key={m} onClick={() => setMode(m)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 border
                    ${mode === m
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(255,183,3,0.25)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}>
                  {m === 'continuous'
                    ? <><Waves className="w-3.5 h-3.5" />{t.continuous}</>
                    : <><Radio className="w-3.5 h-3.5" />{t.pulse}</>}
                </button>
              ))}
            </div>
            {/* Wildlife mode — full-width, distinct amber style */}
            <button onClick={() => setMode('wildlife')}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 border
                ${mode === 'wildlife'
                  ? 'bg-amber-500 text-black border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                  : 'bg-card text-muted-foreground border-border hover:border-amber-500/40'}`}>
              {t.wildlife}
            </button>
            {/* Experimental disclaimer shown only when wildlife mode is active */}
            {mode === 'wildlife' && (
              <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5 mt-1">
                <AlertCircle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                <p className="text-[10px] text-red-300/90 leading-relaxed font-medium">{t.wildlifeDisclaimer}</p>
              </div>
            )}
          </div>

          {/* Presets */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">{t.presets}</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { label: t.puppy,    freq: 15000, desc: '15 kHz' },
                { label: t.standard, freq: 18000, desc: '18 kHz' },
                { label: t.intense,  freq: 20000, desc: '20 kHz' },
              ]).map((p) => (
                <button key={p.freq} onClick={() => setFrequency(p.freq)}
                  className={`flex flex-col items-center py-2.5 px-2 rounded-xl text-center transition-all duration-200 border
                    ${frequency === p.freq
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(255,183,3,0.25)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}>
                  <span className="text-[11px] font-black uppercase tracking-wider">{p.label}</span>
                  <span className="text-[10px] font-bold opacity-70 mt-0.5">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Frequency slider */}
          <div className="space-y-1">
            <div className="flex justify-between items-end mb-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{t.frequency}</label>
              <span className="text-lg font-black text-primary font-mono tracking-tight">
                {(frequency / 1000).toFixed(1)} kHz
              </span>
            </div>
            <input type="range" min="15000" max="20000" step="100" value={frequency}
              onChange={(e) => setFrequency(Number(e.target.value))} aria-label={t.frequency} />
            <div className="flex justify-between text-[10px] text-muted-foreground/60 font-bold tracking-wider pt-1">
              <span>15 kHz</span><span>20 kHz</span>
            </div>
          </div>

          {/* Volume */}
          <div className="space-y-1">
            <div className="flex justify-between items-end mb-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />{t.volume}
              </label>
              <span className="text-lg font-black text-foreground font-mono tracking-tight">{volume}%</span>
            </div>
            <input type="range" min="0" max="100" step="1" value={volume}
              onChange={(e) => setVolume(Number(e.target.value))} aria-label={t.volume} />
          </div>
        </div>

        {/* Earphone warning — not relevant in wildlife mode (audible sound, headphones fine) */}
        {mode !== 'wildlife' && (
          <div className="w-full flex items-start gap-2 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5 mb-3">
            <span className="text-amber-400 text-base leading-none mt-0.5">🎧</span>
            <p className="text-[11px] text-amber-300/90 leading-relaxed font-medium">{t.earphoneWarning}</p>
          </div>
        )}

        {/* Install prompt — only after user has actively used the repeller */}
        <InstallPrompt
          strings={{
            installPromptTitle: t.installPromptTitle,
            installPromptBody:  t.installPromptBody,
            installButton:      t.installButton,
            installDismiss:     t.installDismiss,
            iosInstallHint:     t.iosInstallHint,
          }}
          isRTL={isRTL}
          hasUsedRepeller={showInstallNudge}
        />

        {/* Footer */}
        <div className="mt-2 mb-4 w-full text-center px-2 space-y-2">
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed font-medium">{t.info}</p>
          <p className="text-[10px] text-muted-foreground/50 leading-relaxed font-medium">{t.effectivenessNote}</p>
        </div>

      </div>

      {/* Ad modal — rendered outside the scroll container so it covers everything */}
      {showAdModal && (
        <AdModal
          onComplete={handleAdComplete}
          isRTL={isRTL}
          strings={{
            adWatchTitle:    t.adWatchTitle,
            adWatchSubtitle: t.adWatchSubtitle,
            adSkip:          t.adSkip,
            adSkipIn:        t.adSkipIn,
          }}
        />
      )}

      {/* Welcome onboarding — shown once on first launch */}
      {showWelcome && (
        <WelcomeModal
          onDone={() => setShowWelcome(false)}
          isRTL={isRTL}
          steps={[
            { emoji: '🔊', title: t.welcomeStep1Title, body: t.welcomeStep1Body },
            { emoji: '📱', title: t.welcomeStep2Title, body: t.welcomeStep2Body },
            { emoji: '⭐', title: t.welcomeStep3Title, body: t.welcomeStep3Body },
          ]}
          labelNext={t.welcomeNext}
          labelStart={t.welcomeStart}
          labelSkip={t.welcomeSkip}
        />
      )}
    </div>
  );
}
