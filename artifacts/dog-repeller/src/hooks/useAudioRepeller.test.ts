/**
 * Watchdog tests for useAudioRepeller
 *
 * These tests verify that the 5-second watchdog interval silently recovers
 * from two real-device failure modes:
 *   1. AudioContext suspended (Android screen-dim / battery-saver)
 *   2. Oscillator node gone while context is running (graph torn down mid-session)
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
