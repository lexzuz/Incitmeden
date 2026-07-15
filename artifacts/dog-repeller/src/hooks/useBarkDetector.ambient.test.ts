/**
 * Ambient-sound rejection tests for useBarkDetector.
 *
 * Verifies the fix for: a TV (or other continuous sound) already playing when
 * "start listening" is tapped must NOT be mistaken for a bark, while a real
 * bark — a sudden spike against whatever's ambient — still triggers normally.
 */

import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useBarkDetector } from './useBarkDetector';

function makeMockAnalyser(getByteFrequencyData: (arr: Uint8Array) => void) {
  return {
    fftSize: 2048,
    smoothingTimeConstant: 0.25,
    frequencyBinCount: 1024,
    getByteFrequencyData: vi.fn(getByteFrequencyData),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

// Bark band bins ~23-69 (500-1500Hz), low band bins ~3-13 (80-300Hz)
// at 44100/2048 Hz-per-bin.
function fillBand(arr: Uint8Array, start: number, end: number, value: number) {
  for (let i = start; i <= end; i++) arr[i] = value;
}

describe('useBarkDetector ambient-sound rejection', () => {
  let analyser: ReturnType<typeof makeMockAnalyser>;
  let rafCallback: FrameRequestCallback | null;
  let mockStream: MediaStream;

  const onBarkDetected = vi.fn();
  const onSilence = vi.fn();

  function setup(getByteFrequencyData: (arr: Uint8Array) => void) {
    analyser = makeMockAnalyser(getByteFrequencyData);

    const ctx = {
      state: 'running' as AudioContextState,
      sampleRate: 44100,
      resume: vi.fn(async () => {}),
      close: vi.fn(async () => {}),
      createAnalyser: vi.fn(() => analyser),
      createMediaStreamSource: vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() })),
    };

    vi.stubGlobal('AudioContext', vi.fn(function () { return ctx; }));
  }

  beforeEach(() => {
    const track = {
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    mockStream = {
      getAudioTracks: vi.fn(() => [track]),
      getTracks: vi.fn(() => [track]),
    } as unknown as MediaStream;

    rafCallback = null;
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: vi.fn(async () => mockStream) },
    });
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
      rafCallback = cb;
      return 1;
    }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    onBarkDetected.mockClear();
    onSilence.mockClear();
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

  it('does not fire onBarkDetected for a TV already playing loudly when listening starts', async () => {
    // Sustained mid-band energy from frame one, exactly like a TV a few
    // meters away — no attack transient, never returns to quiet.
    setup((arr) => {
      arr.fill(0);
      fillBand(arr, 23, 69, 150); // bark-band energy
      fillBand(arr, 3, 13, 10);   // low-band energy (still passes the ratio check)
    });

    const { result } = renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));
    await act(async () => { await result.current.startListening(); });

    // Run well past calibration (~60 frames) and several seconds of continued
    // "TV" noise — it must never be treated as a bark.
    await pumpFrames(300);

    expect(onBarkDetected).not.toHaveBeenCalled();
    expect(result.current.state).toBe('listening');
  });

  it('still fires onBarkDetected for a real bark starting from a quiet room', async () => {
    let frame = 0;
    setup((arr) => {
      arr.fill(0);
      frame++;
      // Quiet room for the calibration window (floor seeds near 0),
      // then a sudden loud bark well above that floor.
      if (frame > 60) {
        fillBand(arr, 23, 69, 180); // delta vs floor ~0 = 180 >> 40 threshold
        fillBand(arr, 3, 13, 5);
      }
    });

    const { result } = renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));
    await act(async () => { await result.current.startListening(); });

    await pumpFrames(75); // 60 calibration frames + FRAMES_TO_CONFIRM(6) + margin

    expect(onBarkDetected).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('detected');
  });

  it('rejects a TV that gets slightly louder mid-session after the floor has adapted to it', async () => {
    // TV already on at 100, then creeps up to 128 — a 28-unit rise, below the
    // NOISE_FLOOR_SPIKE_DELTA (40), so must never be treated as a bark.
    let frame = 0;
    setup((arr) => {
      arr.fill(0);
      frame++;
      const level = frame > 200 ? 128 : 100;
      fillBand(arr, 23, 69, level);
      fillBand(arr, 3, 13, 10);
    });

    const { result } = renderHook(() => useBarkDetector({ onBarkDetected, onSilence }));
    await act(async () => { await result.current.startListening(); });

    await pumpFrames(400);

    expect(onBarkDetected).not.toHaveBeenCalled();
    expect(result.current.state).toBe('listening');
  });
});
