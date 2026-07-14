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
  // Scenario 5: visibilitychange (hidden → visible) suspends ctx → watchdog recovers
  // -------------------------------------------------------------------------
  it('calls ctx.resume() and stays in listening state after visibilitychange suspends AudioContext', async () => {
    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    // Start the detector — state should reach 'listening'
    await act(async () => {
      await result.current.startListening();
    });

    expect(result.current.state).toBe('listening');
    mockCtx.resume.mockClear();

    // Simulate the browser suspending the AudioContext when the page becomes hidden,
    // then the page becoming visible again (AudioContext stays suspended until resumed).
    // Tab-foreground closely follows a real user gesture, so the detector retries
    // resume() right away instead of waiting for the next 10 s watchdog tick —
    // recovering as fast as possible mid dog-encounter.
    await act(async () => {
      (mockCtx as any).state = 'suspended';
      // Fire visibilitychange: hidden → visible
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Resume must have been called immediately on tab-foreground, not delayed
    // until the next watchdog tick.
    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
    expect((mockCtx as any).state).toBe('running');

    mockCtx.resume.mockClear();

    // The subsequent watchdog tick should be a no-op since the context has
    // already recovered.
    await act(async () => {
      vi.advanceTimersByTime(10_100);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();

    // Detector must still be in 'listening' state (not stopped or errored)
    expect(result.current.state).toBe('listening');
  });

  // -------------------------------------------------------------------------
  // Scenario 6: multiple suspensions — watchdog fires on every tick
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

  // -------------------------------------------------------------------------
  // Scenario 7 (#64): AudioContext fully closed (not just suspended) mid-session
  // -------------------------------------------------------------------------
  it('transitions to denied instead of hanging when AudioContext is closed mid-session', async () => {
    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    expect(result.current.state).toBe('listening');

    // Simulate the OS tearing the AudioContext down entirely (not merely
    // suspending it) — resume() would throw/no-op on a closed context.
    (mockCtx as any).state = 'closed';
    mockCtx.resume.mockClear();

    await act(async () => {
      vi.advanceTimersByTime(10_100);
    });

    // Must not attempt to resume a closed context...
    expect(mockCtx.resume).not.toHaveBeenCalled();
    // ...and must not hang silently in 'listening' — surfaces as 'denied' instead.
    expect(result.current.state).toBe('denied');
  });
});

// Alias used in scenario 2 — same hook, different name for readability
const useBarkDetected = useBarkDetector;

// ---------------------------------------------------------------------------
// Clock-jump tests
// Verify the watchdog fires at the correct 10 s cadence even when the
// system clock leaps forward (DST change, NTP sync, manual time adjustment).
// ---------------------------------------------------------------------------

describe('useBarkDetector AudioContext watchdog — clock-jump resilience', () => {
  const onBarkDetected = vi.fn();
  const onSilence = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    onBarkDetected.mockClear();
    onSilence.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /**
   * Inert RAF stub for clock-jump tests.
   *
   * The detect loop inside useBarkDetector calls requestAnimationFrame(detect)
   * at the end of every frame, creating a self-perpetuating chain.  When fake
   * timers advance by a large amount, this generates millions of pending
   * setTimeout(0) callbacks and exhausts the heap.
   *
   * This stub fires the callback exactly once (so the hook reaches 'listening')
   * then becomes a no-op for all subsequent calls.  The watchdog setInterval
   * is unaffected and continues to fire at its 10 s cadence.
   */
  function makeInertRaf() {
    let callCount = 0;
    return vi.fn((cb: FrameRequestCallback) => {
      if (callCount === 0) {
        callCount++;
        // Fire the first frame via setTimeout so act() can flush it
        setTimeout(() => cb(0), 0);
      }
      // Subsequent calls (from within detect) return an ID but never schedule.
      return callCount;
    });
  }

  function stubClockJumpEnv(ctx: ReturnType<typeof makeMockAudioContext>['ctx'], stream: MediaStream) {
    vi.stubGlobal('AudioContext', vi.fn(function () { return ctx; }));
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: vi.fn(async () => stream) },
    });
    vi.stubGlobal('requestAnimationFrame', makeInertRaf());
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  }

  /**
   * Scenario A — DST-style clock jump (1 hour forward).
   *
   * Strategy: advance a small number of watchdog ticks both BEFORE and AFTER
   * moving the system clock forward by 1 hour with vi.setSystemTime().  This
   * decouples the jump simulation from timer volume, avoiding OOM while still
   * proving the watchdog fires correctly on either side of the discontinuity.
   *
   * The watchdog uses setInterval (monotonic-like in fake-timer land) so the
   * wall-clock jump must not interrupt or reset it.
   */
  it('watchdog keeps resuming a suspended context after a 1-hour DST clock jump', async () => {
    const track = {
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const stream = {
      getAudioTracks: vi.fn(() => [track]),
      getTracks: vi.fn(() => [track]),
    } as unknown as MediaStream;
    const analyser = makeMockAnalyser();
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    const resumeSpy = vi.fn(async () => {});
    const ctx = {
      get state(): AudioContextState { return 'suspended'; },
      get sampleRate() { return 44100; },
      resume: resumeSpy,
      close: vi.fn(async () => {}),
      createAnalyser: vi.fn(() => analyser),
      createMediaStreamSource: vi.fn(() => source),
    };

    stubClockJumpEnv(ctx, stream);

    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // --- Phase 1: 2 watchdog ticks before the jump ---
    resumeSpy.mockClear();
    await act(async () => { vi.advanceTimersByTime(20_100); }); // 2 × 10 s ticks
    const beforeJump = resumeSpy.mock.calls.length;
    expect(beforeJump).toBe(2);

    // --- Simulate a 1-hour DST clock jump ---
    // vi.setSystemTime moves the wall clock without firing pending timers,
    // replicating what the OS does during a DST or NTP adjustment.
    vi.setSystemTime(Date.now() + 3_600_000);

    // --- Phase 2: 2 more watchdog ticks after the jump ---
    resumeSpy.mockClear();
    await act(async () => { vi.advanceTimersByTime(20_100); }); // 2 × 10 s ticks
    const afterJump = resumeSpy.mock.calls.length;

    // Watchdog must fire at its regular 10 s cadence regardless of wall-clock jump
    expect(afterJump).toBe(2);
  });

  /**
   * Scenario B — NTP sync jump (~30 min forward).
   *
   * Same two-phase strategy.  After an NTP correction moves the wall clock
   * forward, the watchdog must still fire once per 10 s and resume the
   * suspended AudioContext each time.
   */
  it('watchdog keeps resuming a suspended context after a 30-minute NTP clock jump', async () => {
    // Build a permanently-suspended context so every watchdog tick calls resume()
    const { stream } = makeMockMediaStream();
    const analyser = makeMockAnalyser();
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    const resumeSpy = vi.fn(async () => { /* intentionally keeps state = 'suspended' */ });
    const mockCtx = {
      get state(): AudioContextState { return 'suspended'; },
      get sampleRate() { return 44100; },
      resume: resumeSpy,
      close: vi.fn(async () => {}),
      createAnalyser: vi.fn(() => analyser),
      createMediaStreamSource: vi.fn(() => source),
    };

    stubClockJumpEnv(mockCtx, stream);

    const { result } = renderHook(() =>
      useBarkDetector({ onBarkDetected, onSilence }),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // Clear the inline resume() call from startListening
    resumeSpy.mockClear();

    // Phase 1: 3 ticks before jump
    await act(async () => { vi.advanceTimersByTime(30_100); });
    expect(resumeSpy).toHaveBeenCalledTimes(3);

    // Simulate a 30-minute NTP wall-clock jump
    vi.setSystemTime(Date.now() + 1_800_000);

    resumeSpy.mockClear();

    // Phase 2: 3 ticks after jump — cadence must be unchanged
    await act(async () => { vi.advanceTimersByTime(30_100); });
    expect(resumeSpy).toHaveBeenCalledTimes(3);
  });

  /**
   * Scenario C — clock jump while detector is idle.
   *
   * A wall-clock jump must not cause the watchdog to resume any AudioContext
   * when the detector was never started.
   */
  it('does not call resume() after a clock jump when the detector is idle', async () => {
    const built = makeMockAudioContext('suspended');
    const mockCtx = built.ctx;

    stubClockJumpEnv(mockCtx, makeMockMediaStream().stream);

    renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));

    // Jump the clock then advance a couple of ticks
    vi.setSystemTime(Date.now() + 3_600_000);
    await act(async () => { vi.advanceTimersByTime(20_100); });

    // audioCtxRef is null (never started), so resume must never be called
    expect(mockCtx.resume).not.toHaveBeenCalled();
  });
});
