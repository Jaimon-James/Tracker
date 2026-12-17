import { useMemo, useSyncExternalStore } from 'react';

/**
 * A tiny hash router. Screens live at URLs such as ".../Tracker/#/products/12", which
 * work on GitHub Pages (it has no server-side routing) and inside the installed app.
 */

export interface RouteLocation {
  /** Path after the "#", without a trailing slash, e.g. "/products/12". */
  path: string;
  query: URLSearchParams;
}

/** Parses a location hash such as "#/food?date=2026-12-17". */
export function parseHash(hash: string): RouteLocation {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const queryStart = raw.indexOf('?');
  const pathPart = queryStart === -1 ? raw : raw.slice(0, queryStart);
  const queryPart = queryStart === -1 ? '' : raw.slice(queryStart + 1);

  let path = pathPart.trim() || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '') || '/';
  return { path, query: new URLSearchParams(queryPart) };
}

/**
 * Matches a pattern such as "/products/:id" against a path.
 * Returns the named parameters ({ id: "12" }), or null when the path doesn't match.
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);
  if (patternParts.length !== pathParts.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i += 1) {
    const expected = patternParts[i];
    const actual = pathParts[i];
    if (expected.startsWith(':')) {
      try {
        params[expected.slice(1)] = decodeURIComponent(actual);
      } catch {
        return null; // malformed escape sequence
      }
    } else if (expected !== actual) {
      return null;
    }
  }
  return params;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const getHash = () => window.location.hash;

/** The current route; re-renders the caller when it changes. */
export function useRoute(): RouteLocation {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  return useMemo(() => parseHash(hash), [hash]);
}

/** Marks history entries created by `navigate`, so `goBack` knows it can step back. */
interface InAppState {
  inApp: true;
}

/** Opens an in-app path such as "/products/12". */
export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const target = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (target === window.location.hash) return;
  const state: InAppState = { inApp: true };
  if (options.replace) window.history.replaceState(window.history.state, '', target);
  else window.history.pushState(state, '', target);
  // pushState/replaceState don't fire "hashchange", so tell the router ourselves.
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/**
 * Steps back within the app. When there is nothing to go back to (the screen was
 * opened directly), goes to `fallback` instead of leaving the app.
 */
export function goBack(fallback = '/today'): void {
  const state = window.history.state as Partial<InAppState> | null;
  if (state?.inApp) window.history.back();
  else navigate(fallback, { replace: true });
}
