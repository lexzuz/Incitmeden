import { useRef, useState, useCallback, useEffect } from 'react';

export type SoundMode = 'continuous' | 'pulse';

const STORAGE_KEYS = {
  frequency: 'repeller_frequency',
  volume: 'repeller_volume',
  mode: 'repeller_mode',
} as const;

function loadNumber(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  } catch { return fallback; }
}

function loadMode(): SoundMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.mode);
    if (raw === 'continuous' || raw === 'pulse') return raw;
  } catch {}
  return 'continuous';
}

export function useAudioRepeller() {
  const [isActive, setIsActive] = useState(false);
  const [frequency, setFrequency] = useState(() => loadNumber(STORAGE_KEYS.frequency, 18000));
  const [volume, setVolume] = useState(() => loadNumber(STORAGE_KEYS.volume, 80));
  const [mode, setMode] = useState<SoundMode>(loadMode);

  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const lfoRef = useRef<OscillatorNode | null>(null);
  const lfoGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const stopSound = useCallback(() => {
    if (lfoRef.current) {
      try { lfoRef.current.stop(); lfoRef.current.disconnect(); } catch (e) {}
      lfoRef.current = null;
    }
    if (lfoGainRef.current) {
      lfoGainRef.current.disconnect();
      lfoGainRef.current = null;
    }
    if (oscillatorRef.current) {
      try { oscillatorRef.current.stop(); oscillatorRef.current.disconnect(); } catch (e) {}
      oscillatorRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    gainNodeRef.current = null;
    setIsActive(false);
  }, []);

  const startSound = useCallback((frequencyHz: number, volumePct: number, soundMode: SoundMode) => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
    }

    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Stop any existing nodes
    if (lfoRef.current) {
      try { lfoRef.current.stop(); lfoRef.current.disconnect(); } catch (e) {}
      lfoRef.current = null;
    }
    if (lfoGainRef.current) {
      lfoGainRef.current.disconnect();
      lfoGainRef.current = null;
    }
    if (oscillatorRef.current) {
      try { oscillatorRef.current.stop(); oscillatorRef.current.disconnect(); } catch (e) {}
      oscillatorRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.4;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequencyHz, ctx.currentTime);

    if (soundMode === 'pulse') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(2, ctx.currentTime);
      lfoGain.gain.setValueAtTime(volumePct / 200, ctx.currentTime);
      gain.gain.setValueAtTime(volumePct / 200, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start();
      lfoRef.current = lfo;
      lfoGainRef.current = lfoGain;
    } else {
      gain.gain.setValueAtTime(volumePct / 100, ctx.currentTime);
    }

    osc.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);
    osc.start();

    oscillatorRef.current = osc;
    gainNodeRef.current = gain;
    analyserRef.current = analyser;
    setIsActive(true);
  }, []);

  const toggleSound = useCallback(() => {
    if (isActive) {
      stopSound();
    } else {
      startSound(frequency, volume, mode);
    }
  }, [isActive, frequency, volume, mode, startSound, stopSound]);

  // Persist settings to localStorage
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.frequency, String(frequency)); } catch {}
  }, [frequency]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.volume, String(volume)); } catch {}
  }, [volume]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.mode, mode); } catch {}
  }, [mode]);

  // Update frequency smoothly
  useEffect(() => {
    if (isActive && audioContextRef.current && oscillatorRef.current) {
      oscillatorRef.current.frequency.setValueAtTime(frequency, audioContextRef.current.currentTime);
    }
  }, [frequency, isActive]);

  // Update volume smoothly (continuous only)
  useEffect(() => {
    if (isActive && audioContextRef.current && gainNodeRef.current && !lfoRef.current) {
      gainNodeRef.current.gain.setValueAtTime(volume / 100, audioContextRef.current.currentTime);
    }
  }, [volume, isActive]);

  // Restart when mode changes
  useEffect(() => {
    if (isActive) startSound(frequency, volume, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // AudioContext watchdog — every 10 s, check two independent failure modes:
  //   1. Context suspended (Android screen-dim / battery saver) → resume it
  //   2. Oscillator node gone while context is running → recreate the graph
  // Either condition triggers a full startSound so tone generation resumes.
  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(async () => {
      const ctx = audioContextRef.current;
      if (!ctx) return;

      // Step 1 — resume a suspended context
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }

      // Step 2 — check oscillator liveness regardless of context state.
      // If the ref is gone the graph was killed; rebuild it.
      if (!oscillatorRef.current) {
        startSound(frequency, volume, mode);
      }
    }, 5_000);

    return () => clearInterval(interval);
    // frequency/volume/mode captured intentionally so watchdog uses current
    // settings if it needs to recreate the audio graph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, frequency, volume, mode]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (lfoRef.current) { try { lfoRef.current.stop(); lfoRef.current.disconnect(); } catch (e) {} }
      if (oscillatorRef.current) { try { oscillatorRef.current.stop(); oscillatorRef.current.disconnect(); } catch (e) {} }
      if (audioContextRef.current) { audioContextRef.current.close().catch(() => {}); }
    };
  }, []);

  // Called during a user-gesture to unlock AudioContext on iOS before auto-detect starts
  const primeAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  }, []);

  // Expose startSound so bark detector can trigger repeller programmatically
  const startEmitting = useCallback(() => {
    startSound(frequency, volume, mode);
  }, [startSound, frequency, volume, mode]);

  return {
    isActive, frequency, volume, mode,
    setFrequency, setVolume, setMode,
    toggleSound, stopSound, startEmitting, primeAudioContext,
    analyserRef,
  };
}
