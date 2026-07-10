/**
 * Watchdog tests for useBarkDetector
 *
 * These tests verify that the 10-second AudioContext watchdog correctly resumes
 * a suspended AudioContext while the detector is in the 'listening' or 'detected'
 * state — ensuring auto-detect keeps working when the screen locks on Android/iOS.
 */

import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useBarkDetector } from './useBarkDetector';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeMockAnalyser() {
  return {
    fftSize: 2048,
    smoothingTimeConstant: 0.25,
    frequencyBinCount: 1024,
    getByteFrequencyData: vi.fn((arr: Uint8Array) => arr.fill(0)),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function makeMockAudioContext(initialState: AudioContextState = 'running') {
  let _state: AudioContextState = initialState;

  const analyser = makeMockAnalyser();

  const source = {
    connect: vi.fn(),
    disconnect: vi.fn(),
  };

  const resume = vi.fn(async () => {
    _state = 'running';
  });

  const ctx = {
    get state() { return _state; },
    set state(s: AudioContextState) { _state = s; },
    get sampleRate() { return 44100; },
    resume,
    close: vi.fn(async () => { _state = 'closed'; }),
    createAnalyser: vi.fn(() => analyser),
    createMediaStreamSource: vi.fn(() => source),
  };

  return { ctx, analyser, source };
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

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('useBarkDetector AudioContext watchdog', () => {
  let mockCtx: ReturnType<typeof makeMockAudioContext>['ctx'];
  let mockAnalyser: ReturnType<typeof makeMockAnalyser>;
  let mockStream: MediaStream;

  const onBarkDetected = vi.fn();
  const onSilence = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();

    const built = makeMockAudioContext('running');
    mockCtx = built.ctx;
    mockAnalyser = built.analyser;

    const { stream } = makeMockMediaStream();
    mockStream = stream;

    // Stub AudioContext constructor
    vi.stubGlobal(
      'AudioContext',
      vi.fn(function () { return mockCtx; }),
    );

    // Stub getUserMedia to return our mock stream
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn(async () => mockStream),
      },
    });

    // Stub requestAnimationFrame — invoke callback once so detect loop runs,
    // but don't recurse so we stay in control of timing.
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
      // Schedule via setTimeout so act() can flush it
      setTimeout(() => cb(0), 0);
      return 1;
    }));

    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    onBarkDetected.mockClear();
    onSilence.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // Scenario 1: AudioContext suspended while listening → resume() within 10 s
  // -------------------------------------------------------------------------
  it('calls ctx.resume() when AudioContext is suspended while detector is listening', async () => {
    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    // Start the detector — state should reach 'listening'
    await act(async () => {
      await result.current.startListening();
    });

    expect(result.current.state).toBe('listening');

    // Simulate the OS suspending the AudioContext (screen lock / battery saver)
    (mockCtx as any).state = 'suspended';
    mockCtx.resume.mockClear();

    // Advance past one watchdog tick (10 s)
    await act(async () => {
      vi.advanceTimersByTime(10_100);
    });

    // Watchdog must have called resume()
    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Scenario 2: detector in 'detected' state — watchdog still resumes
  // -------------------------------------------------------------------------
  it('calls ctx.resume() when AudioContext is suspended while detector is in detected state', async () => {
    // Return high-energy bark data so the detector transitions to 'detected'
    mockAnalyser.getByteFrequencyData = vi.fn((arr: Uint8Array) => arr.fill(200));

    const { result } = renderHook(() =>
      useBarkDetected({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // Simulate suspension
    (mockCtx as any).state = 'suspended';
    mockCtx.resume.mockClear();

    await act(async () => {
      vi.advanceTimersByTime(10_100);
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Scenario 3: watchdog does NOT call resume() when context is already running
  // -------------------------------------------------------------------------
  it('does not call resume() when AudioContext is running normally', async () => {
    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    mockCtx.resume.mockClear();

    // Advance past several ticks — context stays 'running'
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Scenario 4: watchdog does NOT fire when detector is idle (not started)
  // -------------------------------------------------------------------------
  it('does not call resume() when the detector is idle', async () => {
    renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));

    (mockCtx as any).state = 'suspended';

    await act(async () => {
      vi.advanceTimersByTime(10_100);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Scenario 5: multiple suspensions — watchdog fires on every tick
  // -------------------------------------------------------------------------
  it('calls resume() on each watchdog tick while the context stays suspended', async () => {
    // Build a context whose state is permanently 'suspended' (resume is a no-op)
    const permanentlySuspended = (() => {
      const { stream } = makeMockMediaStream();
      const analyser = makeMockAnalyser();
      const source = { connect: vi.fn(), disconnect: vi.fn() };
      const resumeSpy = vi.fn(async () => { /* intentionally does NOT change state */ });
      const ctx = {
        get state(): AudioContextState { return 'suspended'; },
        get sampleRate() { return 44100; },
        resume: resumeSpy,
        close: vi.fn(async () => {}),
        createAnalyser: vi.fn(() => analyser),
        createMediaStreamSource: vi.fn(() => source),
      };
      return { ctx, stream, resumeSpy };
    })();

    vi.stubGlobal('AudioContext', vi.fn(function () { return permanentlySuspended.ctx; }));
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn(async () => permanentlySuspended.stream),
      },
    });

    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // Clear calls made during startListening (inline resume attempt)
    permanentlySuspended.resumeSpy.mockClear();

    // Three full watchdog ticks — 10 s each
    await act(async () => { vi.advanceTimersByTime(10_100); });
    await act(async () => { vi.advanceTimersByTime(10_000); });
    await act(async () => { vi.advanceTimersByTime(10_000); });

    // resume() should have been called once per tick (≥3 times)
    expect(permanentlySuspended.resumeSpy.mock.calls.length).toBeGreaterThanOrEqual(3);
  });
});

// Alias used in scenario 2 — same hook, different name for readability
const useBarkDetected = useBarkDetector;
