export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'mpw-theme';

export function resolveInitialTheme(stored: string | null, prefersLight: boolean): Theme {
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  return prefersLight ? 'light' : 'dark';
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

export function readTheme(doc: Document = document): Theme {
  return doc.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(
  theme: Theme,
  doc: Document = document,
  storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage,
): void {
  doc.documentElement.dataset.theme = theme;
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable in private contexts; the theme still applies.
  }
}
