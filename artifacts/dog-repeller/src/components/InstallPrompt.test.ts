/**
 * Tests for the 30-day install-banner dismissal logic in InstallPrompt.
 *
 * Verifies that:
 *   1. A dismissal timestamp stored < 30 days ago keeps the banner hidden
 *   2. A dismissal timestamp stored >= 30 days ago makes the banner visible
 *      again and clears the stale localStorage entry
 *   3. The legacy '1' value is migrated to a fresh timestamp (banner stays
 *      hidden but storage is upgraded to the new format)
 *   4. A missing localStorage entry with no cookie shows the banner
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { isDismissed, DISMISSED_KEY, THIRTY_DAYS_MS } from './InstallPrompt';

describe('InstallPrompt dismissal (30-day reset)', () => {
  afterEach(() => {
    localStorage.clear();
    document.cookie = `${DISMISSED_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    vi.restoreAllMocks();
  });

  it('keeps the banner hidden when dismissed less than 30 days ago', () => {
    const recent = Date.now() - (THIRTY_DAYS_MS - 60_000); // 1 minute short of 30 days
    localStorage.setItem(DISMISSED_KEY, String(recent));

    expect(isDismissed()).toBe(true);
    // Entry should remain untouched — not expired yet
    expect(localStorage.getItem(DISMISSED_KEY)).toBe(String(recent));
  });

  it('shows the banner again once 30 days have passed and clears the stale entry', () => {
    const expired = Date.now() - (THIRTY_DAYS_MS + 60_000); // 1 minute past 30 days
    localStorage.setItem(DISMISSED_KEY, String(expired));

    expect(isDismissed()).toBe(false);
    expect(localStorage.getItem(DISMISSED_KEY)).toBeNull();
  });

  it('migrates the legacy "1" value to a fresh timestamp and keeps the banner hidden', () => {
    localStorage.setItem(DISMISSED_KEY, '1');

    expect(isDismissed()).toBe(true);

    const migrated = localStorage.getItem(DISMISSED_KEY);
    expect(migrated).not.toBe('1');
    const migratedTs = Number(migrated);
    expect(Number.isFinite(migratedTs)).toBe(true);
    expect(Date.now() - migratedTs).toBeLessThan(5_000);
  });

  it('shows the banner when there is no localStorage entry and no cookie', () => {
    expect(localStorage.getItem(DISMISSED_KEY)).toBeNull();

    expect(isDismissed()).toBe(false);
  });
});
