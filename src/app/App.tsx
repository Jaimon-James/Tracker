import { useSettingsQuery } from '../db/settings';
import { BottomNav } from './BottomNav';
import { RouteView } from './RouteView';
import { useApplyTheme } from './theme';
import { UpdatePrompt } from './UpdatePrompt';

export function App() {
  const { settings, loaded } = useSettingsQuery();
  useApplyTheme(loaded ? settings.theme : null);

  return (
    <div className="app">
      <main className="app-main">
        <RouteView />
      </main>
      <BottomNav />
      <UpdatePrompt />
    </div>
  );
}
