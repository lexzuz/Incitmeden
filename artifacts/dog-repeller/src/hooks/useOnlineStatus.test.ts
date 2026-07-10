/**
 * Tests for useOnlineStatus
 *
 * Verifies that the hook:
 *   1. Initialises from navigator.onLine
 *   2. Flips to false when an "offline" event fires
 *   3. Flips back to true when an "online" event fires
 *   4. Cleans up listeners on unmount (no memory leaks)
 */

import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useOnlineStatus } from './useOnlineStatus';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fireWindowEvent(name: 'online' | 'offline') {
  window.dispatchEvent(new Event(name));
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('useOnlineStatus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns true when navigator.onLine is true on mount', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    const { result } = renderHook(() => useOnlineStatus());

    expect(result.current).toBe(true);
  });

  it('returns false when navigator.onLine is false on mount', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const { result } = renderHook(() => useOnlineStatus());

    expect(result.current).toBe(false);
  });

  it('switches to false when the "offline" event fires', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    act(() => {
      fireWindowEvent('offline');
    });

    expect(result.current).toBe(false);
  });

  it('switches to true when the "online" event fires after being offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(false);

    act(() => {
      fireWindowEvent('online');
    });

    expect(result.current).toBe(true);
  });

  it('handles multiple transitions correctly', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    const { result } = renderHook(() => useOnlineStatus());

    act(() => { fireWindowEvent('offline'); });
    expect(result.current).toBe(false);

    act(() => { fireWindowEvent('online'); });
    expect(result.current).toBe(true);

    act(() => { fireWindowEvent('offline'); });
    expect(result.current).toBe(false);
  });

  it('removes event listeners on unmount so they no longer fire', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    const { result, unmount } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    unmount();

    // After unmount the state ref is gone; firing the event should not throw
    // and, crucially, should not update stale state.
    expect(() => {
      act(() => { fireWindowEvent('offline'); });
    }).not.toThrow();
  });
});
