import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyTheme,
  nextTheme,
  readTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
} from '../../src/web/lib/theme';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('theme', () => {
  it('resolves the stored theme first', () => {
    expect(resolveInitialTheme('light', false)).toBe('light');
    expect(resolveInitialTheme('dark', true)).toBe('dark');
    expect(resolveInitialTheme(null, true)).toBe('light');
    expect(resolveInitialTheme('invalid', false)).toBe('dark');
  });

  it('toggles between dark and light', () => {
    expect(nextTheme('dark')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
  });

  it('applies and persists the theme', () => {
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(readTheme()).toBe('light');
  });
});
