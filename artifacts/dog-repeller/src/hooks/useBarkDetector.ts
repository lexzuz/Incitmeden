import { useRef, useState, useCallback, useEffect } from 'react';

export type DetectorState = 'idle' | 'requesting' | 'listening' | 'detected' | 'denied' | 'reconnecting';

interface Options {
  onBarkDetected: () => void;
  onSilence: () => void;
  threshold?: number;      // 0–255, minimum bark-band energy to count as bark
  spikeDelta?: number;     // how many units above the ambient noise floor a bark must spike
  silenceDelay?: number;   // ms of quiet before calling onSilence
}

// Core dog-bark fundamental + lower harmonics.
// Narrower than raw speech range to improve discrimination.
const BARK_MIN_HZ = 500;
const BARK_MAX_HZ = 1500;

// Low-frequency band dominated by human voice chest resonance and TV bass.
// Barks have very little energy here relative to mids.
const LOW_MIN_HZ = 80;
const LOW_MAX_HZ = 300;

// Bark band must be at least this much louder than the low band.
// Speech close-up fails this because of strong chest/fundamental energy below 300 Hz.
const BARK_RATIO_MIN = 1.7;

// Require more sustained frames to avoid single-word speech triggering.
const FRAMES_TO_CONFIRM = 6; // ~100 ms at 60 fps

// A bark is a sudden spike against whatever is currently ambient — TV, traffic,
// music playing continuously in the room. The ratio/threshold checks above
// catch bass-heavy sounds, but a loud TV scene (dialogue, effects) sits in the
// same 500–1500 Hz band as a bark and can stay elevated for many seconds, so a
// static threshold alone eventually gets triggered by it. Tracking a slow
// adaptive noise floor and requiring the bark band to jump well above it
// (in absolute terms, not as a ratio) means sound that has already been loud
// for a while stops re-triggering once the floor adapts, while a genuine
// bark — a sharp onset — still spikes well above the floor.
//
// Additive rather than multiplicative: a ratio-based check breaks when the
// floor itself is high (e.g. friends talking, moderate room noise) because
// bark-band values are capped at 255, so e.g. floor=80 × ratio=2.2 = 176,
// which a real bark may never reach. An absolute delta (out of 255) scales
// correctly at any ambient level. Caller can override via the spikeDelta option
// to tune sensitivity (higher = less sensitive, lower = more sensitive).
const NOISE_FLOOR_SPIKE_DELTA = 40;

// Wind noise is broadband and raises the 500–1500 Hz band and the 2–4 kHz band
// roughly equally. A real dog bark concentrates energy in the fundamental range
// (500–1500 Hz) with harmonics that roll off, so the bark band should still
// dominate. Requiring bark energy to exceed 2–4 kHz energy by at least this
// ratio filters gusts without hurting real bark detection.
const WIND_BARK_HIGH_MIN_HZ  = 2000;
const WIND_BARK_HIGH_MAX_HZ  = 4000;
const WIND_BARK_RATIO_MIN    = 1.1;   // bark band must be ≥10 % stronger than 2-4 kHz band
// Time constant for the floor to adapt to sustained ambient sound (~4 s at 60 fps).
const NOISE_FLOOR_ADAPT_RATE = 0.008;

// Whatever is already playing (TV, traffic) when the detector starts must be
// captured as the floor immediately, not learned gradually — otherwise a TV
// that's already on when "start listening" is tapped gets judged against a
// floor of ~0 for the first several seconds and triggers instantly. During
// this short calibration window we track the loudest ambient level seen and
// never treat it as a bark.
const CALIBRATION_FRAMES = 60; // ~1 s at 60 fps

export function useBarkDetector({
  onBarkDetected,
  onSilence,
  threshold = 60,
  spikeDelta = NOISE_FLOOR_SPIKE_DELTA,
  silenceDelay = 600000,
}: Options) {
  const [state, setState] = useState<DetectorState>('idle');
  const [micLevel, setMicLevel] = useState(0); // 0–1 for UI meter

  const streamRef        = useRef<MediaStream | null>(null);
  const audioCtxRef      = useRef<AudioContext | null>(null);
  const analyserRef      = useRef<AnalyserNode | null>(null);
  const rafRef           = useRef<number>(0);
  const silenceTimer     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isBarkingRef     = useRef(false);
  const consecutiveRef   = useRef(0);
  // Slow-moving ambient level for the bark band — lets a real bark be judged
  // relative to whatever background sound (TV, traffic) is already present.
  const noiseFloorRef    = useRef(0);
  const calibrationFramesLeftRef = useRef(CALIBRATION_FRAMES);
  // Guard against concurrent startListening calls (rapid double-tap or
  // React strict-mode double-invoke in dev).
  const isStartingRef = useRef(false);
  // Throttle micLevel state updates — every RAF frame (60 fps) is too frequent
  // and forces a full Home re-render 60×/s. 50 ms ≈ 20 fps is smooth for a
  // meter bar and reduces mobile battery drain.
  const lastMicLevelUpdateRef = useRef(0);
  // Keep live refs so the detect loop picks up changes without a full restart.
  // Without this, sensitivity changes while the detector is running are ignored
  // because threshold / spikeDelta are captured in the startListening closure.
  const silenceDelayRef  = useRef(silenceDelay);
  useEffect(() => { silenceDelayRef.current = silenceDelay; }, [silenceDelay]);
  const thresholdRef  = useRef(threshold);
  useEffect(() => { thresholdRef.current = threshold; }, [threshold]);
  const spikeDeltaRef = useRef(spikeDelta);
  useEffect(() => { spikeDeltaRef.current = spikeDelta; }, [spikeDelta]);

  // Keep a live ref to state so the watchdog interval and track handlers
  // can read it without stale closures.
  const stateRef = useRef<DetectorState>('idle');
  useEffect(() => { stateRef.current = state; }, [state]);

  // ── Track-ended recovery ────────────────────────────────────────────────
  // Guards against concurrent re-acquisition attempts (e.g. two tracks end
  // within milliseconds of each other).
  const reacquiringRef = useRef(false);

  // Tracks the {track, handler} pairs currently registered so we can remove
  // them on cleanup or when swapping to a new stream.
  const trackListenersRef = useRef<Array<{ track: MediaStreamTrack; handler: () => void }>>([]);

  // Stable ref that always points to the current reacquireMic implementation.
  // Needed so track 'ended' event handlers can invoke it without capturing a
  // stale closure.
  const reacquireMicRef = useRef<() => Promise<void>>(async () => {});

  const detachTrackListeners = useCallback(() => {
    for (const { track, handler } of trackListenersRef.current) {
      track.removeEventListener('ended', handler);
    }
    trackListenersRef.current = [];
  }, []);

  const attachTrackListeners = useCallback((stream: MediaStream) => {
    for (const track of stream.getAudioTracks()) {
      const handler = () => {
        // Only attempt re-acquisition while the detector is actively running.
        const s = stateRef.current;
        if (s === 'listening' || s === 'detected') {
          reacquireMicRef.current();
        }
      };
      track.addEventListener('ended', handler);
      trackListenersRef.current.push({ track, handler });
    }
  }, []);

  const cleanup = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    detachTrackListeners();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    isBarkingRef.current = false;
    consecutiveRef.current = 0;
    noiseFloorRef.current = 0;
    calibrationFramesLeftRef.current = CALIBRATION_FRAMES;
    reacquiringRef.current = false;
    isStartingRef.current = false;
    setMicLevel(0);
  }, [detachTrackListeners]);

  const stopListening = useCallback(() => {
    cleanup();
    setState('idle');
  }, [cleanup]);

  // Re-acquires the microphone after the OS has revoked or released the track
  // (e.g. incoming call on Android). Reconnects a new MediaStreamSource to the
  // existing AudioContext and AnalyserNode so the detect RAF loop keeps running
  // without interruption and repeller state is preserved.
  const reacquireMic = useCallback(async () => {
    if (reacquiringRef.current) return;
    reacquiringRef.current = true;
    setState('reconnecting');

    // Drop old listeners and stream, keep AudioContext + analyser alive.
    detachTrackListeners();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });

      const ctx     = audioCtxRef.current;
      const analyser = analyserRef.current;

      // Bail out if the detector was stopped while we were awaiting getUserMedia.
      if (!ctx || !analyser || ctx.state === 'closed') {
        newStream.getTracks().forEach(t => t.stop());
        reacquiringRef.current = false;
        return;
      }

      streamRef.current = newStream;
      if (ctx.state === 'suspended') await ctx.resume();

      // Connect the fresh stream to the existing analyser — the detect loop
      // reads from analyserRef and sees real audio data again immediately.
      const newSource = ctx.createMediaStreamSource(newStream);
      newSource.connect(analyser);

      // Watch this new stream's tracks for future interruptions.
      attachTrackListeners(newStream);
    } catch {
      // Permission was revoked or no device available — let the user know.
      cleanup();
      setState('denied');
      return;
    }

    reacquiringRef.current = false;

    // Re-seed the noise floor so the first second after reconnect doesn't
    // trigger on whatever ambient sound leaked in while we were re-acquiring.
    noiseFloorRef.current = 0;
    calibrationFramesLeftRef.current = CALIBRATION_FRAMES;

    // Return to active state — without this, the UI shows "reconnecting"
    // forever even though the detect RAF loop is already running again.
    setState('listening');
  }, [detachTrackListeners, attachTrackListeners, cleanup]);

  // Keep the ref in sync so event handlers always invoke the latest version.
  useEffect(() => { reacquireMicRef.current = reacquireMic; }, [reacquireMic]);

  const startListening = useCallback(async () => {
    // Guard against concurrent calls (rapid double-tap, React strict-mode).
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    setState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      streamRef.current = stream;

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') await ctx.resume();
      audioCtxRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.25;
      analyserRef.current = analyser;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      // NOT connected to destination → no echo / feedback

      // Listen for the OS revoking the mic track (incoming call, permission
      // revoked mid-session, etc.).
      attachTrackListeners(stream);

      const binCount = analyser.frequencyBinCount; // 1024
      const hzPerBin = ctx.sampleRate / analyser.fftSize;

      // Bark band bins (500–1500 Hz)
      const barkStart = Math.max(0, Math.floor(BARK_MIN_HZ / hzPerBin));
      const barkEnd   = Math.min(binCount - 1, Math.floor(BARK_MAX_HZ / hzPerBin));

      // Low band bins (80–300 Hz) — voice fundamentals and TV bass
      const lowStart  = Math.max(0, Math.floor(LOW_MIN_HZ / hzPerBin));
      const lowEnd    = Math.min(binCount - 1, Math.floor(LOW_MAX_HZ / hzPerBin));

      // High band bins (2000–4000 Hz) — wind filter reference band.
      // Bark fundamentals roll off into this range; wind and white noise do not.
      const highStart = Math.max(0, Math.floor(WIND_BARK_HIGH_MIN_HZ / hzPerBin));
      const highEnd   = Math.min(binCount - 1, Math.floor(WIND_BARK_HIGH_MAX_HZ / hzPerBin));

      const data = new Uint8Array(binCount);

      setState('listening');

      const detect = () => {
        analyser.getByteFrequencyData(data);

        // Average energy in bark band (500–1500 Hz)
        let barkSum = 0;
        for (let i = barkStart; i <= barkEnd; i++) barkSum += data[i];
        const avg = barkSum / (barkEnd - barkStart + 1);

        // Average energy in low band (80–300 Hz)
        let lowSum = 0;
        for (let i = lowStart; i <= lowEnd; i++) lowSum += data[i];
        const lowAvg = lowSum / (lowEnd - lowStart + 1);

        // Average energy in high band (2000–4000 Hz) — used for wind rejection
        let highSum = 0;
        for (let i = highStart; i <= highEnd; i++) highSum += data[i];
        const highAvg = highSum / (highEnd - highStart + 1);

        // Bark ratio: mid band must dominate over low band.
        // Human speech and TV have strong bass; dog barks do not.
        const barkRatio = avg / Math.max(lowAvg, 1);

        // Normalized level for UI — throttled to ~20 fps so we don't force a
        // full Home re-render on every RAF tick (60 fps → 3× fewer re-renders).
        const now = performance.now();
        if (now - lastMicLevelUpdateRef.current >= 50) {
          setMicLevel(Math.min(1, avg / 180));
          lastMicLevelUpdateRef.current = now;
        }

        // Whatever is already playing when we start listening (TV, traffic)
        // must be captured as the floor immediately rather than learned over
        // several seconds — otherwise it gets judged against a floor of ~0
        // for the first moments and triggers instantly. During this brief
        // window we only calibrate; we never treat it as a bark.
        if (calibrationFramesLeftRef.current > 0) {
          noiseFloorRef.current = Math.max(noiseFloorRef.current, avg);
          calibrationFramesLeftRef.current--;
          rafRef.current = requestAnimationFrame(detect);
          return;
        }

        // Bark must stand out above whatever's already ambient, not just be
        // loud in absolute terms — otherwise a TV/speaker playing continuously
        // nearby eventually counts as "loud" on its own.
        // Read sensitivity params from live refs so changes take effect immediately
        // without stopping/restarting the detect loop.
        const isSpike = (avg - noiseFloorRef.current) >= spikeDeltaRef.current;

        // Wind filter: a genuine bark concentrates in 500–1500 Hz and rolls off
        // into 2–4 kHz. Wind and broadband outdoor noise raise both bands nearly
        // equally, so the ratio drops below WIND_BARK_RATIO_MIN.
        const isNotWind = avg / Math.max(highAvg, 1) >= WIND_BARK_RATIO_MIN;

        if (avg >= thresholdRef.current && barkRatio >= BARK_RATIO_MIN && isSpike && isNotWind) {
          consecutiveRef.current++;

          if (consecutiveRef.current >= FRAMES_TO_CONFIRM && !isBarkingRef.current) {
            isBarkingRef.current = true;
            setState('detected');
            onBarkDetected();
          }

          // Reset / extend silence timer on every loud frame using live ref
          if (silenceTimer.current) clearTimeout(silenceTimer.current);
          silenceTimer.current = setTimeout(() => {
            if (isBarkingRef.current) {
              isBarkingRef.current = false;
              consecutiveRef.current = 0;
              setState('listening');
              onSilence();
            }
          }, silenceDelayRef.current);
        } else {
          consecutiveRef.current = Math.max(0, consecutiveRef.current - 1);
        }

        // Let the floor drift slowly toward the current level, but only while
        // we're not actively counting a potential bark — otherwise the bark
        // itself would drag the floor up and mask its own spike.
        if (consecutiveRef.current === 0) {
          noiseFloorRef.current += (avg - noiseFloorRef.current) * NOISE_FLOOR_ADAPT_RATE;
        }

        rafRef.current = requestAnimationFrame(detect);
      };

      // Guard cleared — the detect loop is running; concurrent startListening
      // calls can now be accepted again (e.g. after a future stopListening).
      isStartingRef.current = false;
      rafRef.current = requestAnimationFrame(detect);
    } catch {
      cleanup();
      setState('denied');
    }
  // threshold and spikeDelta are read via live refs inside the detect loop,
  // so they do NOT need to be in the dep array — the loop picks up new values
  // automatically without a restart.
  }, [onBarkDetected, onSilence, cleanup, attachTrackListeners]);

  // AudioContext watchdog — every 10 s, resume the detector's AudioContext if Android
  // suspended it while the detector is actively listening or has detected a bark.
  // The detect loop keeps ticking via requestAnimationFrame but reads silence when the
  // context is suspended; resuming it silently restores real microphone data.
  //
  // #64 — a 'suspended' context can be resumed, but a 'closed' one cannot: some
  // OSes fully tear down the AudioContext (rather than just suspending it) under
  // memory pressure or after certain system audio interruptions. resume() on a
  // closed context throws and does nothing, so without this branch the detector
  // was silently stuck in 'listening' forever — reading data from a dead graph
  // with no indication anything was wrong. Surface it as 'denied' (the same
  // terminal state already used elsewhere for unrecoverable mic/audio failures)
  // instead of hanging silently.
  useEffect(() => {
    const tryResume = async () => {
      const s = stateRef.current;
      if (s !== 'listening' && s !== 'detected') return;
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'closed') {
        cleanup();
        setState('denied');
        return;
      }
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }
    };

    const interval = setInterval(tryResume, 10_000);

    // Some browsers only allow `resume()` to succeed from within a real user
    // gesture — the interval above alone can silently fail to recover a
    // suspended context. Retrying on the next tap/touch and on tab-foreground
    // (both count as, or closely follow, a user gesture) catches the case
    // that matters most: someone picking their phone back up mid dog-attack.
    document.addEventListener('pointerdown', tryResume);
    document.addEventListener('touchstart', tryResume);
    const onVisible = () => { if (document.visibilityState === 'visible') tryResume(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('pointerdown', tryResume);
      document.removeEventListener('touchstart', tryResume);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [cleanup]);

  // Stop if component unmounts
  useEffect(() => () => cleanup(), [cleanup]);

  return { state, micLevel, startListening, stopListening };
}
