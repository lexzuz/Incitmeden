/**
 * Tests for OfflineIndicator
 *
 * Verifies that the banner:
 *   1. Is absent when the device is online
 *   2. Appears with the correct text and icon when offline
 *   3. Has the correct ARIA attributes for screen-reader users
 *   4. Disappears again when connectivity is restored
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { OfflineIndicator } from './OfflineIndicator';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fireWindowEvent(name: 'online' | 'offline') {
  window.dispatchEvent(new Event(name));
}

// jsdom/happy-dom has no navigator.serviceWorker by default, so
// useSwCached() falls back to 'unsupported' and the offline banner renders
// its "not cached yet" (role="alert") variant instead of the expected
// "repeller still works offline" (role="status") one. Stub a controller so
// tests reflect a returning visitor whose SW is already active — the
// realistic case these tests are meant to cover.
function stubServiceWorkerCached() {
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

describe('OfflineIndicator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // useSwCached now always starts 'uncached' and resolves to 'cached' via an
  // async precache check. All tests must await that resolution before asserting.

  it('renders nothing when the device is online', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    render(<OfflineIndicator />);

    // Wait for the async precache check to resolve → 'cached', so the
    // caching-nudge banner disappears and nothing is shown while online.
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('renders the banner when the device is offline', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
  });

  it('displays the correct user-facing message when offline', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    await waitFor(() =>
      expect(screen.getByText(/repeller still works offline/i)).toBeTruthy(),
    );
  });

  it('has aria-live="polite" so screen readers announce it non-intrusively', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    await waitFor(() => {
      const banner = screen.getByRole('status');
      expect(banner.getAttribute('aria-live')).toBe('polite');
    });
  });

  it('appears when the "offline" event fires while the component is mounted', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    render(<OfflineIndicator />);

    // Wait for cache check to resolve so online-state shows nothing
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());

    act(() => { fireWindowEvent('offline'); });

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
      expect(screen.getByText(/repeller still works offline/i)).toBeTruthy();
    });
  });

  it('disappears when the "online" event fires after being offline', async () => {
    stubServiceWorkerCached();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());

    act(() => { fireWindowEvent('online'); });

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});
