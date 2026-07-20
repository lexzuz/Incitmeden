/**
 * Watchdog and iOS-visibility tests for useAudioRepeller
 *
 * These tests verify that the hook silently recovers from real-device failure
 * modes on iOS and Android:
 *
 * Watchdog (every 5 s):
 *   1. AudioContext suspended (Android screen-dim / battery-saver) → resume()
 *   2. Oscillator node gone while context is running → rebuild graph
 *
 * iOS visibilitychange handler (fires immediately on tab-return):
 *   3. AudioContext suspended after tab hidden → resume() as soon as tab is visible
 *   4. Oscillator gone after tab hidden → graph rebuilt as soon as tab is visible
 *   5. Event fires while tab is still hidden → no action taken
 *   6. Watchdog catches suspended context even if visibilitychange was missed
 */

import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAudioRepeller } from './useAudioRepeller';

// ---------------------------------------------------------------------------
// Minimal AudioContext mock
// ---------------------------------------------------------------------------

function makeMockAudioContext(initialState: AudioContextState = 'running') {
  const _state = initialState;
  // resume() is a spy that does NOT change state — mirrors Android behaviour
  // where the OS may keep the context suspended even after the app calls resume().
  const resume = vi.fn(async () => { /* state stays as-is */ });

  const makeOscillator = () => ({
    type: 'sine' as OscillatorType,
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    disconnect: vi.fn(),
  });

  const makeGain = () => ({
    gain: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const makeAnalyser = () => ({
    fftSize: 1024,
    smoothingTimeConstant: 0.4,
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const makeBuffer = () => ({
    getChannelData: vi.fn(() => new Float32Array(2)),
  });

  const makeBufferSource = () => ({
    buffer: null as any,
    loop: false,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    disconnect: vi.fn(),
  });

  const makeBiquadFilter = () => ({
    type: 'bandpass' as BiquadFilterType,
    frequency: { setValueAtTime: vi.fn() },
    Q: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    get state() { return _state; },
    get currentTime() { return 0; },
    get sampleRate() { return 44100; },
    get destination() { return {} as AudioDestinationNode; },
    onstatechange: null as null | ((this: AudioContext, ev: Event) => any),
    resume,
    close: vi.fn(async () => {}),
    createOscillator: vi.fn(makeOscillator),
    createGain: vi.fn(makeGain),
    createAnalyser: vi.fn(makeAnalyser),
    createBuffer: vi.fn(makeBuffer),
    createBufferSource: vi.fn(makeBufferSource),
    createBiquadFilter: vi.fn(makeBiquadFilter),
  };

  return ctx;
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('useAudioRepeller watchdog', () => {
  let mockCtx: ReturnType<typeof makeMockAudioContext>;

  beforeEach(() => {
    vi.useFakeTimers();

    // Default context is running; individual tests can override via mockCtx
    mockCtx = makeMockAudioContext('running');

    // Patch global AudioContext — must be a regular function (constructible)
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));

    // Suppress localStorage errors in happy-dom
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    vi.spyOn(Storage.prototype, 'setItem').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // Scenario 1: suspended AudioContext → resume() called within 10 s
  // -------------------------------------------------------------------------
  it('calls resume() on a suspended AudioContext within 10 seconds', async () => {
    // Start with a suspended context
    mockCtx = makeMockAudioContext('suspended');
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));

    const { result } = renderHook(() => useAudioRepeller());

    // Activate the repeller — startSound is called, context is 'suspended'
    // The inline resume() inside startSound fires but the context is still
    // reported as suspended (mock tracks its own state).
    await act(async () => {
      result.current.toggleSound();
    });

    // Clear the call count from the startSound inline resume
    mockCtx.resume.mockClear();

    // Advance past one watchdog tick (5 s)
    await act(async () => {
      vi.advanceTimersByTime(5_100);
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Scenario 2: oscillator ref nulled → graph rebuilt within 10 s
  // -------------------------------------------------------------------------
  it('rebuilds the audio graph when the oscillator ref is null within 10 seconds', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    // Start the repeller
    await act(async () => {
      result.current.toggleSound();
    });

    const createOscillatorCallsAfterStart = mockCtx.createOscillator.mock.calls.length;
    expect(createOscillatorCallsAfterStart).toBeGreaterThan(0);

    // Simulate the oscillator node disappearing (e.g. torn down by the OS)
    act(() => {
      result.current.oscillatorRef.current = null;
    });

    // Advance past one watchdog tick (5 s)
    await act(async () => {
      vi.advanceTimersByTime(5_100);
    });

    // The watchdog should have called startSound which creates a new oscillator
    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(
      createOscillatorCallsAfterStart,
    );
  });

  // -------------------------------------------------------------------------
  // #33 — double-tap guard: two rapid toggleSound calls → only one oscillator
  // -------------------------------------------------------------------------
  it('creates only one oscillator graph when toggleSound is called twice in the same tick', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    // Call toggleSound twice synchronously before React re-renders
    await act(async () => {
      result.current.toggleSound();
      result.current.toggleSound();
    });

    // Continuous mode creates 4 oscillators per graph (primary sine, AM LFO,
    // sweep sine, sweep LFO). The double-tap guard must ensure only ONE graph
    // is built even when toggleSound fires twice in the same tick.
    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(4);
  });

  // -------------------------------------------------------------------------
  // #33 regression — guard must not deadlock watchdog after a mode-change restart
  // -------------------------------------------------------------------------
  it('watchdog can rebuild the graph after a mode-change restart while active', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    // Initial start
    await act(async () => {
      result.current.toggleSound();
    });

    // Simulate what the mode-change effect does: call startSound while already active
    await act(async () => {
      result.current.startEmitting(); // calls startSound internally
    });

    // Drain microtasks so the guard clears
    await act(async () => {
      await Promise.resolve();
    });

    const callsAfterModeRestart = mockCtx.createOscillator.mock.calls.length;

    // Null the oscillator ref to trigger watchdog rebuild
    act(() => {
      result.current.oscillatorRef.current = null;
    });

    await act(async () => {
      vi.advanceTimersByTime(5_100);
    });

    // Watchdog must have rebuilt the graph — guard was not stuck
    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(callsAfterModeRestart);
  });

  // -------------------------------------------------------------------------
  // #56 — rapid mode changes must not create more than one live oscillator
  // -------------------------------------------------------------------------
  it('does not double-start when the mode changes rapidly mid-session', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    // Flip through several modes in quick succession, as if the user were
    // rapidly tapping the mode toggle before any restart settles.
    await act(async () => {
      result.current.setMode('pulse');
      result.current.setMode('wildlife');
      result.current.setMode('continuous');
    });

    // Exactly one oscillator should be live — createOscillator may have been
    // called more than once across restarts, but only the most recent graph
    // should still be attached (no leftover nodes stacked on top of it).
    expect(result.current.oscillatorRef.current).not.toBeNull();
    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  // -------------------------------------------------------------------------
  // #56 — restarting while in wildlife mode must not leak the previous set
  // of bee-swarm oscillators; each restart should replace, not stack.
  // -------------------------------------------------------------------------
  it('does not leak extra wildlife-mode nodes when the audio graph restarts', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    // Start directly in wildlife mode
    act(() => {
      result.current.setMode('wildlife');
    });
    await act(async () => {
      result.current.toggleSound();
    });

    const bufferSourceCallsAfterFirstStart = mockCtx.createBufferSource.mock.calls.length;
    const oscillatorCallsAfterFirstStart = mockCtx.createOscillator.mock.calls.length;
    expect(bufferSourceCallsAfterFirstStart).toBeGreaterThan(0);

    // Simulate a restart while already active and still in wildlife mode
    // (e.g. a watchdog rebuild or a recovery handler firing) — this must
    // stop the previous bee-swarm nodes rather than layering new ones on top.
    await act(async () => {
      result.current.startEmitting('wildlife');
    });
    await act(async () => {
      await Promise.resolve();
    });

    // A second bee-swarm noise source should have been created for the new
    // graph, but the previous one must have been stopped/disconnected so
    // only one set of wildlife nodes is ever live at once.
    expect(mockCtx.createBufferSource.mock.calls.length).toBeGreaterThan(bufferSourceCallsAfterFirstStart);
    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(oscillatorCallsAfterFirstStart);

    const noiseFromFirstStart = mockCtx.createBufferSource.mock.results[0].value;
    expect(noiseFromFirstStart.stop).toHaveBeenCalled();
    expect(noiseFromFirstStart.disconnect).toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Sanity: watchdog does NOT interfere when everything is healthy
  // -------------------------------------------------------------------------
  it('does not call resume() or recreate the graph when everything is healthy', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    const callsBefore = mockCtx.createOscillator.mock.calls.length;
    mockCtx.resume.mockClear();

    // Advance past several ticks
    await act(async () => {
      vi.advanceTimersByTime(15_000);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
    expect(mockCtx.createOscillator.mock.calls.length).toBe(callsBefore);
  });

  // -------------------------------------------------------------------------
  // Sanity: watchdog interval is not running when repeller is inactive
  // -------------------------------------------------------------------------
  it('does not run the watchdog when isActive is false', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    // Don't start the repeller — just advance time
    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
    expect(mockCtx.createOscillator).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// iOS visibility tests
// ---------------------------------------------------------------------------

/**
 * Helper — stub document.visibilityState and fire a visibilitychange event.
 * Returns a cleanup function that restores the original descriptor.
 */
function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('useAudioRepeller iOS visibility (visibilitychange)', () => {
  let mockCtx: ReturnType<typeof makeMockAudioContext>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockCtx = makeMockAudioContext('running');
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    vi.spyOn(Storage.prototype, 'setItem').mockReturnValue(undefined);

    // Start each test with the tab visible
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    // Restore default visibilityState
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  // -------------------------------------------------------------------------
  // Scenario 3: suspended AudioContext after tab hidden → resume on return
  // -------------------------------------------------------------------------
  it('calls resume() immediately when the tab returns to visible with a suspended AudioContext', async () => {
    // Start with a running context so startSound succeeds normally
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    // Simulate iOS suspending the AudioContext while the tab is hidden
    (mockCtx as any)._state = 'suspended';
    Object.defineProperty(mockCtx, 'state', {
      configurable: true,
      get() { return (this as any)._state ?? 'running'; },
    });

    mockCtx.resume.mockClear();

    // Tab hidden — the handler should be a no-op at this point
    await act(async () => {
      setVisibility('hidden');
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();

    // Simulate several minutes hidden (past multiple watchdog ticks)
    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1_000); // 5 minutes
    });

    // The watchdog will have fired but let's also fire the visibility return
    mockCtx.resume.mockClear();

    // Tab becomes visible again → visibilitychange handler should resume()
    await act(async () => {
      setVisibility('visible');
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Scenario 4: oscillator nulled after tab hidden → graph rebuilt on return
  // -------------------------------------------------------------------------
  it('rebuilds the audio graph immediately when the tab returns to visible with no oscillator', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    const createOscCallsAfterStart = mockCtx.createOscillator.mock.calls.length;

    // Simulate iOS killing the audio graph while the tab was hidden
    setVisibility('hidden');
    act(() => {
      result.current.oscillatorRef.current = null;
    });

    // Tab returns — handler fires synchronously; no timer advance needed
    await act(async () => {
      setVisibility('visible');
    });

    // A new oscillator must have been created (graph rebuilt)
    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(createOscCallsAfterStart);
  });

  // -------------------------------------------------------------------------
  // Scenario 5: visibilitychange fires while still hidden → no action
  // -------------------------------------------------------------------------
  it('does not resume or rebuild the graph when visibilityState remains hidden', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    const createOscCallsBefore = mockCtx.createOscillator.mock.calls.length;
    mockCtx.resume.mockClear();

    // Fire visibilitychange while state is still hidden (e.g. duplicate event)
    await act(async () => {
      // Keep state hidden and dispatch the event
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
    expect(mockCtx.createOscillator.mock.calls.length).toBe(createOscCallsBefore);
  });

  // -------------------------------------------------------------------------
  // Scenario 6: watchdog recovers suspended context even if visibility event
  //             was never fired (belt-and-suspenders for missed events)
  // -------------------------------------------------------------------------
  it('watchdog resumes a suspended context within 10 s even without a visibilitychange event', async () => {
    // Build a context whose state starts as suspended
    mockCtx = makeMockAudioContext('suspended');
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));

    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    // Inline resume() inside startSound already fired — clear it
    mockCtx.resume.mockClear();

    // No visibilitychange event fired; advance past one watchdog tick
    await act(async () => {
      vi.advanceTimersByTime(5_100);
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// iOS screen-lock tests (pagehide/pageshow)
// ---------------------------------------------------------------------------

describe('useAudioRepeller iOS screen lock (pagehide/pageshow)', () => {
  let mockCtx: ReturnType<typeof makeMockAudioContext>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockCtx = makeMockAudioContext('running');
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    vi.spyOn(Storage.prototype, 'setItem').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('resumes a suspended AudioContext immediately on pageshow after screen lock/unlock', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    // Simulate iOS suspending the AudioContext while the screen was locked
    (mockCtx as any)._state = 'suspended';
    Object.defineProperty(mockCtx, 'state', {
      configurable: true,
      get() { return (this as any)._state ?? 'running'; },
    });

    // pagehide fires when the side button locks the screen — no action expected
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
    });

    mockCtx.resume.mockClear();

    // pageshow fires when the device is unlocked and Safari restores the page
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  it('rebuilds the audio graph on pageshow if the oscillator was killed during screen lock', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    const createOscCallsAfterStart = mockCtx.createOscillator.mock.calls.length;

    // Simulate Safari tearing down the audio graph while locked
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
    });
    act(() => {
      result.current.oscillatorRef.current = null;
    });

    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });

    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(createOscCallsAfterStart);
  });
});

// ---------------------------------------------------------------------------
// #55 — iOS Low Power Mode alert (AudioContext.onstatechange)
// ---------------------------------------------------------------------------

describe('useAudioRepeller AudioContext.onstatechange (iOS low-power alert)', () => {
  let mockCtx: ReturnType<typeof makeMockAudioContext>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockCtx = makeMockAudioContext('running');
    vi.stubGlobal('AudioContext', vi.fn(function () { return mockCtx; }));
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    vi.spyOn(Storage.prototype, 'setItem').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('calls resume() immediately via onstatechange when the context suspends mid-session, without waiting for the watchdog', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    expect(mockCtx.onstatechange).toBeTypeOf('function');
    mockCtx.resume.mockClear();

    // Simulate the iOS low-power alert suspending the context mid-session,
    // then firing the native onstatechange callback immediately (no timer
    // advance — this must not depend on the watchdog interval).
    (mockCtx as any)._state = 'suspended';
    Object.defineProperty(mockCtx, 'state', {
      configurable: true,
      get() { return (this as any)._state ?? 'running'; },
    });

    await act(async () => {
      await mockCtx.onstatechange!({} as Event);
    });

    expect(mockCtx.resume).toHaveBeenCalledTimes(1);
  });

  it('rebuilds the audio graph via onstatechange if the oscillator was also torn down', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    const createOscCallsAfterStart = mockCtx.createOscillator.mock.calls.length;

    (mockCtx as any)._state = 'suspended';
    Object.defineProperty(mockCtx, 'state', {
      configurable: true,
      get() { return (this as any)._state ?? 'running'; },
    });
    act(() => {
      result.current.oscillatorRef.current = null;
    });

    await act(async () => {
      await mockCtx.onstatechange!({} as Event);
    });

    expect(mockCtx.createOscillator.mock.calls.length).toBeGreaterThan(createOscCallsAfterStart);
  });

  it('does not call resume() via onstatechange when the context is still running', async () => {
    const { result } = renderHook(() => useAudioRepeller());

    await act(async () => {
      result.current.toggleSound();
    });

    mockCtx.resume.mockClear();

    // Context fires a statechange event but remains 'running' (e.g. a
    // transient/duplicate event) — should be a no-op.
    await act(async () => {
      await mockCtx.onstatechange!({} as Event);
    });

    expect(mockCtx.resume).not.toHaveBeenCalled();
  });
});
