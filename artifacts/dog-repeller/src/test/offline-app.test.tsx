/**
 * offline-app.test.tsx
 *
 * Integration-level test for offline behaviour.
 *
 * Simulates what happens after a user has visited once (cache warm) and then
 * loses connectivity.  The test confirms that:
 *
 *   1. The full app shell renders without crashing when navigator.onLine = false
 *   2. The offline indicator banner is shown
 *   3. Core repeller UI elements (title, main button) are present and usable
 *      — i.e. the app is functional, not just "not crashed"
 *   4. The banner disappears when connectivity is restored
 *
 * Browser APIs that are irrelevant to this test (AudioContext, getUserMedia,
 * WakeLock) are stubbed so the render does not fail due to missing browser
 * primitives in the happy-dom environment.
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import App from '../App';

// ---------------------------------------------------------------------------
// Stub heavyweight browser APIs not available in happy-dom
// ---------------------------------------------------------------------------

function stubBrowserApis() {
  // AudioContext
  const mockCtx = {
    state: 'suspended' as AudioContextState,
    currentTime: 0,
    sampleRate: 44100,
    destination: {} as AudioDestinationNode,
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createOscillator: vi.fn(() => ({
      type: 'sine' as OscillatorType,
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      disconnect: vi.fn(),
    })),
    createGain: vi.fn(() => ({
      gain: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createAnalyser: vi.fn(() => ({
      fftSize: 1024,
      smoothingTimeConstant: 0.4,
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createBuffer: vi.fn(() => ({ getChannelData: vi.fn(() => new Float32Array(2)) })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      loop: false,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      disconnect: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass' as BiquadFilterType,
      frequency: { setValueAtTime: vi.fn() },
      Q: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
  };
  vi.stubGlobal('AudioContext', vi.fn(() => mockCtx));

  // getUserMedia — return a never-resolving promise (no mic access in tests)
  // Patch only mediaDevices, leaving navigator.onLine getter intact.
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: vi.fn(() => new Promise(() => {})) },
    configurable: true,
    writable: true,
  });

  // localStorage — suppress errors
  vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});

  // jsdom/happy-dom has no navigator.serviceWorker by default, so
  // useSwCached() falls back to 'unsupported' and OfflineIndicator renders
  // its "not cached yet" (role="alert") variant instead of the expected
  // "repeller still works offline" (role="status") one. Stub a controller
  // so tests reflect a returning visitor whose SW is already active — the
  // realistic case these tests are meant to cover.
  Object.defineProperty(navigator, 'serviceWorker', {
    value: {
      controller: {},
      getRegistration: vi.fn(async () => ({ active: {} })),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    configurable: true,
    writable: true,
  });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('App offline behaviour', () => {
  beforeEach(() => {
    stubBrowserApis();
    // Mark the welcome modal as already seen so it doesn't block the main UI
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
      // WelcomeModal reads 'hundstopp_welcomed' and expects '1' (see WelcomeModal.tsx:4-7)
      if (key === 'hundstopp_welcomed') return '1';
      return null;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // ── Test 1 ────────────────────────────────────────────────────────────────
  it('renders the full app shell without crashing when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    expect(() => render(<App />)).not.toThrow();
  });

  // ── Test 2 ────────────────────────────────────────────────────────────────
  it('shows the offline indicator banner when the device has no connection', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<App />);

    // useSwCached resolves asynchronously — wait for 'cached' state
    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
      expect(screen.getByText(/repeller still works offline/i)).toBeTruthy();
    });
  });

  // ── Test 3 ────────────────────────────────────────────────────────────────
  it('displays the app title so the user knows they are in the right place', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<App />);

    // The branded title is rendered in the app shell — confirming the UI painted
    expect(screen.getByText('incitmeden')).toBeTruthy();
  });

  // ── Test 4 ────────────────────────────────────────────────────────────────
  it('shows the main repeller button so core functionality is accessible offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<App />);

    // The big activate/deactivate button must be present
    const button = screen.getByRole('button', { name: /start/i });
    expect(button).toBeTruthy();
  });

  // ── Test 5 ────────────────────────────────────────────────────────────────
  it('removes the offline banner when connectivity is restored', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<App />);
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());

    act(() => { window.dispatchEvent(new Event('online')); });

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});
