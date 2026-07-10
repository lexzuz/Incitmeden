import { useRef, useState, useCallback, useEffect } from 'react';

export type DetectorState = 'idle' | 'requesting' | 'listening' | 'detected' | 'denied';

interface Options {
  onBarkDetected: () => void;
  onSilence: () => void;
  threshold?: number;      // 0–255, energy level to count as bark
  silenceDelay?: number;   // ms of quiet before calling onSilence
}

// Dog barks sit between ~400 Hz and ~4 kHz
const BARK_MIN_HZ = 400;
const BARK_MAX_HZ = 4000;
const FRAMES_TO_CONFIRM = 3; // consecutive loud frames before triggering (~50 ms)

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
      const startBin = Math.max(0, Math.floor(BARK_MIN_HZ / hzPerBin));
      const endBin   = Math.min(binCount - 1, Math.floor(BARK_MAX_HZ / hzPerBin));
      const data = new Uint8Array(binCount);

      setState('listening');

      const detect = () => {
        analyser.getByteFrequencyData(data);

        // Average energy in bark band
        let sum = 0;
        for (let i = startBin; i <= endBin; i++) sum += data[i];
        const avg = sum / (endBin - startBin + 1);

        // Normalized level for UI (0–1)
        setMicLevel(Math.min(1, avg / 180));

        if (avg >= threshold) {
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
