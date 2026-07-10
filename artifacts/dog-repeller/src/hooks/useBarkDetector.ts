import { useRef, useState, useCallback, useEffect } from 'react';

export type DetectorState = 'idle' | 'requesting' | 'listening' | 'detected' | 'denied';

interface Options {
  onBarkDetected: () => void;
  onSilence: () => void;
  threshold?: number;      // 0–255, energy level to count as bark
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

export function useBarkDetector({
  onBarkDetected,
  onSilence,
  threshold = 60,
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
  // Keep a live ref so the detect loop picks up changes without restart
  const silenceDelayRef  = useRef(silenceDelay);
  useEffect(() => { silenceDelayRef.current = silenceDelay; }, [silenceDelay]);

  // Keep a live ref to state so the watchdog interval can read it without stale closures
  const stateRef = useRef<DetectorState>('idle');
  useEffect(() => { stateRef.current = state; }, [state]);

  const cleanup = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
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
    setMicLevel(0);
  }, []);

  const stopListening = useCallback(() => {
    cleanup();
    setState('idle');
  }, [cleanup]);

  const startListening = useCallback(async () => {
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

      const binCount = analyser.frequencyBinCount; // 1024
      const hzPerBin = ctx.sampleRate / analyser.fftSize;

      // Bark band bins (500–1500 Hz)
      const barkStart = Math.max(0, Math.floor(BARK_MIN_HZ / hzPerBin));
      const barkEnd   = Math.min(binCount - 1, Math.floor(BARK_MAX_HZ / hzPerBin));

      // Low band bins (80–300 Hz) — voice fundamentals and TV bass
      const lowStart  = Math.max(0, Math.floor(LOW_MIN_HZ / hzPerBin));
      const lowEnd    = Math.min(binCount - 1, Math.floor(LOW_MAX_HZ / hzPerBin));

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

        // Bark ratio: mid band must dominate over low band.
        // Human speech and TV have strong bass; dog barks do not.
        const barkRatio = avg / Math.max(lowAvg, 1);

        // Normalized level for UI (0–1)
        setMicLevel(Math.min(1, avg / 180));

        if (avg >= threshold && barkRatio >= BARK_RATIO_MIN) {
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

        rafRef.current = requestAnimationFrame(detect);
      };

      rafRef.current = requestAnimationFrame(detect);
    } catch {
      cleanup();
      setState('denied');
    }
  }, [threshold, silenceDelay, onBarkDetected, onSilence, cleanup]);

  // AudioContext watchdog — every 10 s, resume the detector's AudioContext if Android
  // suspended it while the detector is actively listening or has detected a bark.
  // The detect loop keeps ticking via requestAnimationFrame but reads silence when the
  // context is suspended; resuming it silently restores real microphone data.
  useEffect(() => {
    const interval = setInterval(async () => {
      const s = stateRef.current;
      if (s !== 'listening' && s !== 'detected') return;
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }
    }, 10_000);

    return () => clearInterval(interval);
  }, []);

  // Stop if component unmounts
  useEffect(() => () => cleanup(), [cleanup]);

  return { state, micLevel, startListening, stopListening };
}
