import { useAppData } from '../../app/appData';
import { SelectField } from '../../components/fields';
import { Switch } from '../../components/Switch';
import { updateSettings } from '../../db/settings';
import { formatClock } from '../../lib/workout';

const REST_OPTIONS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((seconds) => ({
  value: String(seconds),
  label: seconds < 60 ? `${seconds} seconds` : formatClock(seconds),
}));

/** Settings → Workout: the optional exercise timer and the rest timer. */
export function WorkoutSettingsSection() {
  const { settings } = useAppData();
  return (
    <div className="card form">
      <Switch
        id="setting-exercise-timer"
        label="Exercise timer"
        description="Start and finish each exercise to time it, and time the whole workout. Leave it off if you log workouts afterwards."
        checked={settings.exerciseTimerEnabled}
        onChange={(exerciseTimerEnabled) => void updateSettings({ exerciseTimerEnabled })}
      />
      <Switch
        id="setting-rest-timer"
        label="Rest timer"
        description="Counts down after each set you log."
        checked={settings.restTimerEnabled}
        onChange={(restTimerEnabled) => void updateSettings({ restTimerEnabled })}
      />
      {settings.restTimerEnabled && (
        <>
          <SelectField
            id="setting-rest-seconds"
            label="Rest between sets"
            value={String(settings.restTimerSeconds)}
            options={REST_OPTIONS}
            onChange={(value) => void updateSettings({ restTimerSeconds: Number(value) })}
          />
          <Switch
            id="setting-rest-sound"
            label="Sound when rest ends"
            checked={settings.restTimerSound}
            onChange={(restTimerSound) => void updateSettings({ restTimerSound })}
          />
          <Switch
            id="setting-rest-vibrate"
            label="Vibrate when rest ends"
            description="On phones that support it (not iPhones)."
            checked={settings.restTimerVibrate}
            onChange={(restTimerVibrate) => void updateSettings({ restTimerVibrate })}
          />
        </>
      )}
    </div>
  );
}
