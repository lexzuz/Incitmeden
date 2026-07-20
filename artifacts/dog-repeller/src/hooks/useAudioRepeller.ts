import { useRef, useState, useCallback, useEffect } from 'react';
import { safeStorage } from '../utils/safeStorage';

export type SoundMode = 'continuous' | 'pulse' | 'wildlife';

const STORAGE_KEYS = {
  frequency: 'repeller_frequency',
  volume: 'repeller_volume',
  mode: 'repeller_mode',
} as const;

function loadNumber(key: string, fallback: number): number {
  const raw = safeStorage.getItem(key);
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function loadMode(): SoundMode {
  const raw = safeStorage.getItem(STORAGE_KEYS.mode);
  if (raw === 'continuous' || raw === 'pulse' || raw === 'wildlife') return raw;
  return 'continuous';
}

export function useAudioRepeller() {
  const [isActive, setIsActive] = useState(false);
  const [frequency, setFrequency] = useState(() => loadNumber(STORAGE_KEYS.frequency, 18000));
  const [volume, setVolume] = useState(() => loadNumber(STORAGE_KEYS.volume, 100));
  const [mode, setMode] = useState<SoundMode>(loadMode);

  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const lfoRef = useRef<OscillatorNode | null>(null);
  const lfoGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // AM LFO gain node for continuous mode — stored separately so the volume
  // update effect can adjust its depth without having to search extraNodesRef.
  const amLfoGainRef = useRef<GainNode | null>(null);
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

  // #67 — stop/disconnect every live audio node ref (oscillator, LFO, LFO
  // gain, analyser, and wildlife-mode extra nodes) and clear the refs. This
  // used to be copy-pasted into stopSound, startSound (to clear the previous
  // graph before building a new one), and the unmount cleanup effect — the
  // exact pattern that caused the #56 extraNodesRef leak, where one of the
  // three copies quietly fell out of sync with the others. Routing every
  // call site through this one helper makes that class of drift impossible:
  // a future new node type only needs to be added here once.
  const teardownAudioNodes = useCallback(() => {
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
    if (amLfoGainRef.current) {
      amLfoGainRef.current.disconnect();
      amLfoGainRef.current = null;
    }
    if (oscillatorRef.current) {
      try { oscillatorRef.current.stop(); oscillatorRef.current.disconnect(); } catch (e) {}
      oscillatorRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
  }, []);

  const stopSound = useCallback(() => {
    teardownAudioNodes();
    gainNodeRef.current = null;
    isStartingRef.current = false;
    setIsActive(false);
  }, [teardownAudioNodes]);

  const startSound = useCallback((frequencyHz: number, volumePct: number, soundMode: SoundMode) => {
    // #33 — prevent silent double-start from rapid taps before state updates
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    activeModeRef.current = soundMode;
    // try/finally ensures isStartingRef is always cleared even if an exception
    // is thrown synchronously below (e.g. AudioContext constructor throws on a
    // closed context). Without this, the guard would stay true forever and
    // block every subsequent startSound call.
    try {

    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
    }

    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Stop any existing nodes, including wildlife-mode extra nodes (#56 —
    // these must be cleared on every restart while active, not just on
    // stopSound/unmount, or the previous set keeps running underneath a
    // freshly built one).
    teardownAudioNodes();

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
      // Continuous mode — layer two simultaneous ultrasound signals for
      // maximum coverage and range:
      //
      // 1. Primary: stable sine at the centre frequency (existing behaviour).
      // 2. Sweep: second sine that drifts ±2 500 Hz around the centre at 0.3 Hz
      //    (~3 s per cycle). Covers the full production range of the phone
      //    speaker and the sensitivity peak of dog hearing in one pass.
      // 3. AM at 12 Hz: rapid amplitude pulsing on the primary tone. Pulsed
      //    signals propagate further and are harder for the animal to ignore
      //    than a static tone.
      //
      // Primary gain is set to 60 % base so the 12 Hz AM peaks land at 100 %
      // without clipping (base 0.6 + AM depth 0.4 = 1.0 peak).
      const vol = volumePct / 100;
      gain.gain.setValueAtTime(vol * 0.6, ctx.currentTime);

      // AM modulation on primary
      const amLfo = ctx.createOscillator();
      amLfo.type = 'sine';
      amLfo.frequency.setValueAtTime(12, ctx.currentTime);
      const amLfoGain = ctx.createGain();
      amLfoGain.gain.setValueAtTime(vol * 0.4, ctx.currentTime);
      amLfo.connect(amLfoGain);
      amLfoGain.connect(gain.gain);
      amLfo.start();
      amLfoGainRef.current = amLfoGain;
      extraNodesRef.current.push(amLfo, amLfoGain);

      // Sweep oscillator
      const sweepOsc = ctx.createOscillator();
      sweepOsc.type = 'sine';
      sweepOsc.frequency.setValueAtTime(frequencyHz, ctx.currentTime);

      // LFO modulates sweep oscillator frequency ±2 500 Hz
      const sweepLfo = ctx.createOscillator();
      sweepLfo.type = 'sine';
      sweepLfo.frequency.setValueAtTime(0.3, ctx.currentTime);
      const sweepLfoGain = ctx.createGain();
      sweepLfoGain.gain.setValueAtTime(2500, ctx.currentTime);
      sweepLfo.connect(sweepLfoGain);
      sweepLfoGain.connect(sweepOsc.frequency);
      sweepLfo.start();

      const sweepGain = ctx.createGain();
      sweepGain.gain.setValueAtTime(vol * 0.8, ctx.currentTime);
      sweepOsc.connect(sweepGain);
      sweepGain.connect(analyser);
      sweepOsc.start();

      extraNodesRef.current.push(sweepOsc, sweepGain, sweepLfo, sweepLfoGain);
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
    } finally {
      // Safety net: if any synchronous exception above leaves isStartingRef
      // true, every subsequent startSound call would be silently blocked.
      // The microtask path already clears it on the happy path; this finally
      // only fires on the throw path and is therefore a no-op in normal use.
      // (Promise.resolve microtask already queued above still runs too, which
      // is harmless since setting false twice is idempotent.)
      if (isStartingRef.current) {
        Promise.resolve().then(() => { isStartingRef.current = false; });
      }
    }
  }, [teardownAudioNodes]);

  const toggleSound = useCallback(() => {
    if (isActive) {
      stopSound();
    } else {
      startSound(frequency, volume, mode);
    }
  }, [isActive, frequency, volume, mode, startSound, stopSound]);

  // Persist settings to localStorage
  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.frequency, String(frequency));
  }, [frequency]);
  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.volume, String(volume));
  }, [volume]);
  useEffect(() => {
    safeStorage.setItem(STORAGE_KEYS.mode, mode);
  }, [mode]);

  // Update oscillator frequency smoothly during active playback
  useEffect(() => {
    if (isActive && audioContextRef.current && oscillatorRef.current) {
      oscillatorRef.current.frequency.setValueAtTime(frequency, audioContextRef.current.currentTime);
    }
  }, [frequency, isActive]);

  // Update volume smoothly — formula is mode-specific because each mode sets
  // up a different gain topology. Applying a flat volumePct/100 to gainNode
  // overwrites the AM base gain in continuous mode (causing clipping) and
  // the complex gain mix in wildlife mode.
  useEffect(() => {
    if (!isActive || !audioContextRef.current) return;
    const ctx = audioContextRef.current;
    const vol = volume / 100;
    const m = activeModeRef.current;
    if (m === 'continuous') {
      // Continuous: primary gain is 60 % base + 40 % AM depth
      if (gainNodeRef.current) gainNodeRef.current.gain.setValueAtTime(vol * 0.6, ctx.currentTime);
      if (amLfoGainRef.current) amLfoGainRef.current.gain.setValueAtTime(vol * 0.4, ctx.currentTime);
    } else if (m === 'pulse') {
      // Pulse: LFO gain and DC offset are both vol/2
      if (gainNodeRef.current) gainNodeRef.current.gain.setValueAtTime(vol / 2, ctx.currentTime);
      if (lfoGainRef.current) lfoGainRef.current.gain.setValueAtTime(vol / 2, ctx.currentTime);
    }
    // Wildlife: multi-oscillator mix — a full restart (mode-change effect) is
    // the only safe way to rescale it without touching every individual node.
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

  // #66 — four independent interruption sources (tab-hide, iOS screen lock,
  // OS low-power suspend, and the plain watchdog poll) all need the exact
  // same recovery: resume a suspended context, then rebuild the graph with
  // activeModeRef (never the selector `mode`) if the oscillator is gone.
  // That logic used to be copy-pasted into four separate handlers (#32, #54,
  // #55, and the watchdog below); any future tweak — e.g. a new failure
  // check, a different backoff, a fix to which mode gets restored — had to
  // be applied in all four places or it would silently drift out of sync.
  // Routing every handler through this single function makes drift
  // structurally impossible: there is only one place left to edit.
  const attemptRecovery = useCallback(async () => {
    const ctx = audioContextRef.current;
    if (!ctx) return;
    if (ctx.state === 'closed') {
      // A closed AudioContext cannot be resumed — the OS fully tore it down
      // (memory pressure, audio session conflict). Clear state and let the
      // user restart manually rather than hanging silently in a dead graph.
      audioContextRef.current = null;
      stopSound();
      return;
    }
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch {}
    }
    if (!oscillatorRef.current) {
      startSound(frequency, volume, activeModeRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frequency, volume, startSound]);

  // #32 — iOS hides the tab → AudioContext suspends, graph may be killed.
  // visibilitychange fires immediately when the user returns; recover there
  // rather than waiting for the next 5 s watchdog tick.
  useEffect(() => {
    if (!isActive) return;
    const handleVisible = () => {
      if (document.visibilityState !== 'visible') return;
      attemptRecovery();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [isActive, attemptRecovery]);

  // #54 — iOS screen lock (side button) fires pagehide/pageshow rather than
  // (or in addition to) visibilitychange. Safari may suspend/tear down the
  // AudioContext across that lifecycle without ever firing visibilitychange,
  // so recover on pageshow too rather than relying solely on the
  // visibilitychange handler above or waiting for the next watchdog tick.
  useEffect(() => {
    if (!isActive) return;
    const handlePageShow = () => attemptRecovery();
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [isActive, attemptRecovery]);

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

    const handleStateChange = () => {
      if (ctx.state === 'suspended') attemptRecovery();
    };

    ctx.onstatechange = handleStateChange;
    return () => {
      if (ctx.onstatechange === handleStateChange) ctx.onstatechange = null;
    };
  }, [isActive, attemptRecovery]);

  // AudioContext watchdog — every 5 s, fall back to the same recovery for
  // any interruption the three event-driven handlers above didn't catch
  // (e.g. Android screen-dim/battery saver, which fires neither
  // visibilitychange nor a context statechange in some OEM browsers).
  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => attemptRecovery(), 5_000);
    return () => clearInterval(interval);
  }, [isActive, attemptRecovery]);

  // Cleanup — stop all nodes before closing context so wildlife-mode
  // extra nodes (bee oscillators, noise source) don't outlive the component.
  useEffect(() => {
    return () => {
      teardownAudioNodes();
      if (audioContextRef.current) { audioContextRef.current.close().catch(() => {}); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
