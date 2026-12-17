import { useMemo } from 'react';
import { ConfirmProvider } from '../components/ConfirmProvider';
import { useProfileQuery } from '../db/profile';
import { useSettingsQuery } from '../db/settings';
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow';
import { AppDataContext } from './appData';
import { BottomNav } from './BottomNav';
import { RouteView } from './RouteView';
import { useApplyTheme } from './theme';
import { UpdatePrompt } from './UpdatePrompt';

export function App() {
  const { settings, loaded: settingsLoaded } = useSettingsQuery();
  const { profile, loaded: profileLoaded } = useProfileQuery();
  useApplyTheme(settingsLoaded ? settings.theme : null);

  const appData = useMemo(() => (profile ? { settings, profile } : null), [settings, profile]);
  const loaded = settingsLoaded && profileLoaded;
  const needsOnboarding = !settings.onboardingComplete || !appData;

  return (
    <ConfirmProvider>
      <div className="app">
        {/* Nothing is shown for the moment it takes to open the database. */}
        {loaded &&
          (needsOnboarding ? (
            <OnboardingFlow initialUnit={settings.weightUnit} />
          ) : (
            <AppDataContext value={appData}>
              <main className="app-main">
                <RouteView />
              </main>
              <BottomNav />
            </AppDataContext>
          ))}
        <UpdatePrompt holdOfflineNotice={!loaded || needsOnboarding} />
      </div>
    </ConfirmProvider>
  );
}
