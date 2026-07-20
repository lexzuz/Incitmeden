/**
 * Mic deny → re-grant recovery test (task #57)
 *
 * Exercises the real wiring used by Home.tsx: useBarkDetector's
 * onBarkDetected callback invokes useAudioRepeller's startEmitting.
 *
 * Scenario:
 *   1. User denies mic access (getUserMedia rejects) → detector state 'denied'.
 *   2. User re-grants mic access later in the same session (getUserMedia
 *      resolves) → startListening() succeeds → detector reaches 'listening'.
 *   3. A bark is detected → startEmitting() fires the repeller.
 *
 * Verifies the AudioContext/oscillator graph created by startEmitting after
 * this deny→grant cycle is a single, clean graph — not a stale leftover from
 * an earlier attempt and not a double-started one.
 */

import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAudioRepeller } from './useAudioRepeller';
import { useBarkDetector } from './useBarkDetector';

function makeMockAnalyser() {
  return {
    fftSize: 2048,
    smoothingTimeConstant: 0.25,
    frequencyBinCount: 1024,
    // Bark band bins (~23-69 for 500-1500Hz @ 44100/2048 Hz-per-bin) loud,
    // low band bins (~3-13 for 80-300Hz) quiet — reliably trips detection.
    getByteFrequencyData: vi.fn((arr: Uint8Array) => {
      arr.fill(0);
      for (let i = 23; i <= 69; i++) arr[i] = 200;
    }),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function makeMockGain() {
  return { gain: { setValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
}

function makeMockOscillator(oscillators: any[]) {
  const osc = {
    type: 'sine',
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  oscillators.push(osc);
  return osc;
}

// Tracks every oscillator created by the *repeller's* AudioContext so the
// test can assert exactly one is live after the deny→grant→bark cycle.
let repellerOscillators: any[];

function makeMockAudioContext() {
  const analyser = makeMockAnalyser();
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  let _state: AudioContextState = 'running';

  const ctx: any = {
    get state() { return _state; },
    set state(s: AudioContextState) { _state = s; },
    get currentTime() { return 0; },
    get sampleRate() { return 44100; },
    destination: {},
    resume: vi.fn(async () => { _state = 'running'; }),
    close: vi.fn(async () => { _state = 'closed'; }),
    createAnalyser: vi.fn(() => analyser),
    createMediaStreamSource: vi.fn(() => source),
    createGain: vi.fn(() => makeMockGain()),
    createOscillator: vi.fn(() => makeMockOscillator(repellerOscillators)),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass', frequency: { setValueAtTime: vi.fn() }, Q: { setValueAtTime: vi.fn() },
      connect: vi.fn(), disconnect: vi.fn(),
    })),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(1) })),
    createBufferSource: vi.fn(() => ({
      buffer: null, loop: false, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    })),
  };

  return { ctx, detectorAnalyser: analyser };
}

function makeMockMediaStream() {
  const track = {
    stop: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as MediaStreamTrack;
  const stream = {
    getAudioTracks: vi.fn(() => [track]),
    getTracks: vi.fn(() => [track]),
  } as unknown as MediaStream;
  return { stream, track };
}

describe('mic deny → re-grant recovery (task #57)', () => {
  let detectorAnalyser: ReturnType<typeof makeMockAudioContext>['detectorAnalyser'];
  let rafCallback: FrameRequestCallback | null;
  let getUserMedia: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    repellerOscillators = [];
    rafCallback = null;

    // Every `new AudioContext()` call — from either hook — gets its own
    // fresh mock instance; the repeller's oscillators are tracked globally.
    vi.stubGlobal('AudioContext', vi.fn(function () {
      const built = makeMockAudioContext();
      detectorAnalyser = built.detectorAnalyser;
      return built.ctx;
    }));

    getUserMedia = vi.fn();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
      rafCallback = cb;
      return 1;
    }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    try { localStorage.clear(); } catch {}
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function pumpFrames(n: number) {
    for (let i = 0; i < n; i++) {
      const cb = rafCallback;
      rafCallback = null;
      if (!cb) break;
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { cb(0); });
    }
  }

  it('recovers cleanly and starts exactly one oscillator after deny then re-grant', async () => {
    const repeller = renderHook(() => useAudioRepeller());

    const onBarkDetected = () => repeller.result.current.startEmitting();
    const onSilence = () => repeller.result.current.stopSound();

    const detector = renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));

    // --- Step 1: user denies mic access ---
    getUserMedia.mockRejectedValueOnce(new DOMException('Permission denied', 'NotAllowedError'));
    await act(async () => { await detector.result.current.startListening(); });
    expect(detector.result.current.state).toBe('denied');
    expect(repellerOscillators.length).toBe(0);

    // --- Step 2: user re-grants mic access ---
    const { stream } = makeMockMediaStream();
    getUserMedia.mockResolvedValue(stream);
    await act(async () => { await detector.result.current.startListening(); });
    expect(detector.result.current.state).toBe('listening');

    // --- Step 3: a bark is detected, triggering startEmitting() ---
    // The room is quiet for the ~1 s calibration window the detector uses to
    // learn the ambient noise floor, then a bark starts — mirroring a real
    // dog bark starting from relative quiet rather than constant loud audio
    // from frame one (which the detector would correctly treat as ambient,
    // e.g. a TV already playing, not a bark).
    let frame = 0;
    detectorAnalyser.getByteFrequencyData = vi.fn((arr: Uint8Array) => {
      arr.fill(0);
      frame++;
      if (frame > 60) {
        for (let i = 23; i <= 69; i++) arr[i] = 200;
      }
    });
    await pumpFrames(70); // 60 calibration frames + FRAMES_TO_CONFIRM(6) + margin

    expect(detector.result.current.state).toBe('detected');
    expect(repeller.result.current.isActive).toBe(true);

    // Continuous mode builds 4 oscillators per graph (primary sine, AM LFO,
    // sweep sine, sweep LFO). Exactly one full graph must exist — no stale
    // graph from the earlier denied attempt, no double-start.
    expect(repellerOscillators.length).toBe(4);
    expect(repellerOscillators[0].start).toHaveBeenCalledTimes(1);
    expect(repellerOscillators[0].stop).not.toHaveBeenCalled();

    // A second bark-detected callback (e.g. a fresh bark while still active)
    // legitimately rebuilds the graph — but it must tear down the previous
    // graph before starting a new one, so exactly one full graph (4 osc) stays live.
    await act(async () => { onBarkDetected(); });
    const liveOscillators = repellerOscillators.filter(o => o.stop.mock.calls.length === 0);
    expect(liveOscillators.length).toBe(4);
    expect(repellerOscillators[0].stop).toHaveBeenCalledTimes(1);
  });
});
