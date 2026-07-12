import { useRef, useState, useCallback, useEffect } from 'react';

export type SoundMode = 'continuous' | 'pulse' | 'wildlife';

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
    if (raw === 'continuous' || raw === 'pulse' || raw === 'wildlife') return raw;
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
  // Extra nodes used by wildlife mode (bee swarm oscillators + noise)
  const extraNodesRef = useRef<AudioNode[]>([]);
  // Guard against concurrent startSound calls (rapid double-tap)
  const isStartingRef = useRef(false);
  // Tracks whichever mode is actually sounding right now — may differ from
  // the user-selected `mode` when bark auto-detect forces ultrasound while
  // Wildlife is selected for manual use (see startEmitting below). Recovery
  // logic (watchdog, visibilitychange) must resume with THIS mode, not the
  // selector state, or a recovered tone could silently flip to bee-swarm.
  const activeModeRef = useRef<SoundMode>(mode);

  const stopSound = useCallback(() => {
    // Clean up any extra nodes created by wildlife mode
    extraNodesRef.current.forEach(node => {
      try { if ('stop' in node) (node as any).stop(); node.disconnect(); } catch {}
    });
    extraNodesRef.current = [];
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
    isStartingRef.current = false;
    setIsActive(false);
  }, []);

  const startSound = useCallback((frequencyHz: number, volumePct: number, soundMode: SoundMode) => {
    // #33 — prevent silent double-start from rapid taps before state updates
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    activeModeRef.current = soundMode;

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
    // #56 — extraNodesRef (wildlife-mode bee oscillators + noise source) was
    // never cleared here, only in stopSound/unmount. Any restart while active
    // (mode-change effect, watchdog rebuild, visibility/pageshow recovery)
    // left the previous set of extra nodes running and layered a brand new
    // set on top — a silent "double start" that compounded with every
    // restart instead of ever being audible as an error.
    if (extraNodesRef.current.length > 0) {
      extraNodesRef.current.forEach(node => {
        try { if ('stop' in node) (node as any).stop(); node.disconnect(); } catch (e) {}
      });
      extraNodesRef.current = [];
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
    } else if (soundMode === 'wildlife') {
      // Bee swarm synthesis: multiple sawtooth oscillators at bee-wing frequencies
      // (~200 Hz fundamental) with AM modulation and band-pass noise texture.
      // Research basis: tigers and elephants avoid active bee swarms (Oxford 2020).
      const vol = volumePct / 100;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      gain.gain.setValueAtTime(vol * 0.25, ctx.currentTime);

      // AM modulation — makes buzzing feel alive
      const amLfo = ctx.createOscillator();
      const amGain = ctx.createGain();
      amLfo.frequency.setValueAtTime(6, ctx.currentTime);
      amGain.gain.setValueAtTime(vol * 0.2, ctx.currentTime);
      amLfo.connect(amGain);
      amGain.connect(gain.gain);
      amLfo.start();
      extraNodesRef.current.push(amLfo, amGain);

      // Three more detuned bee oscillators for swarm width
      [218, 243, 267].forEach(freq => {
        const beeOsc = ctx.createOscillator();
        const beeGain = ctx.createGain();
        beeOsc.type = 'sawtooth';
        beeOsc.frequency.setValueAtTime(freq, ctx.currentTime);
        beeGain.gain.setValueAtTime(vol * 0.14, ctx.currentTime);
        beeOsc.connect(beeGain);
        beeGain.connect(analyser);
        beeOsc.start();
        extraNodesRef.current.push(beeOsc, beeGain);
      });

      // Band-pass filtered noise for airy swarm texture
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(250, ctx.currentTime);
      bpf.Q.setValueAtTime(1.5, ctx.currentTime);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(vol * 0.07, ctx.currentTime);
      noise.connect(bpf);
      bpf.connect(noiseGain);
      noiseGain.connect(analyser);
      noise.start();
      extraNodesRef.current.push(noise, bpf, noiseGain);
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
    // Clear the guard via microtask so it is still true for the remainder of
    // the current synchronous call stack (blocking a double-tap in the same
    // tick) but is cleared before any async caller (watchdog interval,
    // visibilitychange handler, mode-change effect) tries to call startSound.
    Promise.resolve().then(() => { isStartingRef.current = false; });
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

  // Update oscillator frequency smoothly during active playback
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
    // #56 — guard against a restart landing while a previous startSound call
    // is still in flight (e.g. rapid taps on the mode toggle). startSound
    // already no-ops when isStartingRef is set, but checking here too keeps
    // every call site of startSound consistently defended rather than
    // relying solely on the callee.
    if (isActive && !isStartingRef.current) startSound(frequency, volume, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // #32 — iOS hides the tab → AudioContext suspends, graph may be killed.
  // visibilitychange fires immediately when the user returns; resume + rebuild there
  // rather than waiting for the next 5 s watchdog tick.
  useEffect(() => {
    if (!isActive) return;
    const handleVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      const ctx = audioContextRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }
      if (!oscillatorRef.current) {
        startSound(frequency, volume, activeModeRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, frequency, volume]);

  // #54 — iOS screen lock (side button) fires pagehide/pageshow rather than
  // (or in addition to) visibilitychange. Safari may suspend/tear down the
  // AudioContext across that lifecycle without ever firing visibilitychange,
  // so resume + rebuild on pageshow too rather than relying solely on the
  // visibilitychange handler above or waiting for the next watchdog tick.
  useEffect(() => {
    if (!isActive) return;
    const handlePageShow = async () => {
      const ctx = audioContextRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }
      if (!oscillatorRef.current) {
        startSound(frequency, volume, activeModeRef.current);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, frequency, volume]);

  // #55 — iOS's system-level Low Power Mode alert can suspend the
  // AudioContext without ever firing visibilitychange or pageshow (the tab
  // stays visible/foregrounded the whole time), leaving a silence window
  // until the next watchdog tick. Listening directly on the AudioContext's
  // onstatechange closes that gap immediately: it fires the instant the
  // context transitions to 'suspended', regardless of what caused it.
  useEffect(() => {
    if (!isActive) return;
    const ctx = audioContextRef.current;
    if (!ctx) return;

    const handleStateChange = async () => {
      if (ctx.state !== 'suspended') return;
      try { await ctx.resume(); } catch {}
      if (!oscillatorRef.current) {
        startSound(frequency, volume, activeModeRef.current);
      }
    };

    ctx.onstatechange = handleStateChange;
    return () => {
      if (ctx.onstatechange === handleStateChange) ctx.onstatechange = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, frequency, volume]);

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
        startSound(frequency, volume, activeModeRef.current);
      }
    }, 5_000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, frequency, volume]);

  // Cleanup — stop all nodes before closing context so wildlife-mode
  // extra nodes (bee oscillators, noise source) don't outlive the component.
  useEffect(() => {
    return () => {
      extraNodesRef.current.forEach(node => {
        try { if ('stop' in node) (node as any).stop(); node.disconnect(); } catch {}
      });
      extraNodesRef.current = [];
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

  // Expose startSound so bark detector can trigger repeller programmatically.
  // Accepts an optional override mode: auto-detect always wants ultrasound
  // (this app's primary purpose is dogs), even if Wildlife is currently
  // selected for manual use — so it passes 'continuous'/'pulse' explicitly
  // without touching the persisted `mode` selection.
  const startEmitting = useCallback((overrideMode?: SoundMode) => {
    // #56 — same in-flight guard as the mode-change effect; startSound also
    // no-ops on isStartingRef, but checking here avoids relying solely on
    // the callee for a caller (bark auto-detect) that can fire in bursts.
    if (isStartingRef.current) return;
    startSound(frequency, volume, overrideMode ?? mode);
  }, [startSound, frequency, volume, mode]);

  return {
    isActive, frequency, volume, mode,
    setFrequency, setVolume, setMode,
    toggleSound, stopSound, startEmitting, primeAudioContext,
    analyserRef,
    // Exposed so tests can simulate oscillator loss (watchdog coverage)
    oscillatorRef,
  };
}
