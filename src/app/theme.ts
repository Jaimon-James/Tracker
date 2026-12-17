import { useEffect } from 'react';
import type { ThemePreference } from '../db/types';

/** Mirrors the theme into localStorage so index.html can apply it before the first paint. */
export const THEME_STORAGE_KEY = 'tracker.theme';

/** Browser toolbar colours; they match --bg in global.css. */
const THEME_COLORS = { dark: '#0f172a', light: '#f4f6fa' } as const;

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference !== 'system') return preference;
  return darkQuery().matches ? 'dark' : 'light';
}

export function applyTheme(preference: ThemePreference): void {
  const theme = resolveTheme(preference);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable (e.g. private browsing); the theme still applies.
  }
}

/**
 * Applies the theme preference and follows the system setting while it is "system".
 * Pass null until settings have loaded, to keep the theme index.html already applied.
 */
export function useApplyTheme(preference: ThemePreference | null): void {
  useEffect(() => {
    if (!preference) return;
    applyTheme(preference);
    if (preference !== 'system') return;
    const media = darkQuery();
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [preference]);
}
