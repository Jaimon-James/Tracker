import { createContext, useContext } from 'react';
import type { AppSettings, Profile } from '../db/types';

/**
 * Settings and profile, loaded once by <App> before any screen renders, so screens
 * get them without a loading state (and weights never flash in the wrong unit).
 */
export interface AppData {
  settings: AppSettings;
  profile: Profile;
}

export const AppDataContext = createContext<AppData | null>(null);

/** Available on every screen after onboarding. */
export function useAppData(): AppData {
  const data = useContext(AppDataContext);
  if (!data) throw new Error('useAppData() is only available once onboarding is complete.');
  return data;
}
