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
import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { OfflineIndicator } from './OfflineIndicator';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fireWindowEvent(name: 'online' | 'offline') {
  window.dispatchEvent(new Event(name));
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('OfflineIndicator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing when the device is online', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    render(<OfflineIndicator />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('renders the banner when the device is offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('displays the correct user-facing message when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    expect(
      screen.getByText(/repeller still works offline/i),
    ).toBeTruthy();
  });

  it('has aria-live="polite" so screen readers announce it non-intrusively', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);

    const banner = screen.getByRole('status');
    expect(banner.getAttribute('aria-live')).toBe('polite');
  });

  it('appears when the "offline" event fires while the component is mounted', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    render(<OfflineIndicator />);
    expect(screen.queryByRole('status')).toBeNull();

    act(() => {
      fireWindowEvent('offline');
    });

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText(/repeller still works offline/i)).toBeTruthy();
  });

  it('disappears when the "online" event fires after being offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineIndicator />);
    expect(screen.getByRole('status')).toBeTruthy();

    act(() => {
      fireWindowEvent('online');
    });

    expect(screen.queryByRole('status')).toBeNull();
  });
});
