import { useEffect, useRef } from 'react';
import { Icon } from '../../components/Icon';
import { clearRest, extendRest, finishExerciseTimer, startExerciseTimer } from '../../db/workouts';
import type { AppSettings, SessionExercise, WorkoutSession } from '../../db/types';
import { playBeep, vibrate } from '../../lib/alerts';
import { useNow } from '../../lib/useNow';
import { formatClock, formatMinutes, restRemaining, secondsBetween } from '../../lib/workout';

/** How long "Rest over" stays before it clears itself. */
const REST_OVER_VISIBLE_MS = 30_000;
/** A rest that ended longer ago than this (app was closed) doesn't beep on return. */
const ALERT_GRACE_MS = 60_000;

/** The running workout time, from the first exercise timer start. */
export function SessionClock({ session }: { session: WorkoutSession }) {
  const running = session.status === 'in_progress' && session.startedAt !== undefined;
  const now = useNow(running);
  if (session.startedAt === undefined || session.status !== 'in_progress') return null;
  return (
    <p className="session-clock" role="timer" aria-label="Workout time">
      <Icon name="clock" size={18} />
      Workout time <strong>{formatClock(secondsBetween(session.startedAt, now))}</strong>
    </p>
  );
}

/** Start / Finish for one exercise when the exercise timer is on. */
export function ExerciseTimer({ item }: { item: SessionExercise }) {
  const running = item.timerStartedAt !== undefined && item.timerEndedAt === undefined;
  const now = useNow(running);
  const id = item.id ?? -1;

  if (item.timerStartedAt === undefined) {
    return (
      <button type="button" className="btn btn-sm timer-button" onClick={() => void startExerciseTimer(id)}>
        <Icon name="play" size={16} />
        Start
      </button>
    );
  }
  if (running) {
    return (
      <span className="exercise-timer">
        <span role="timer" className="timer-running">
          {formatClock(secondsBetween(item.timerStartedAt, now))}
        </span>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void finishExerciseTimer(id)}>
          <Icon name="check" size={16} />
          Finish exercise
        </button>
      </span>
    );
  }
  return (
    <span className="exercise-timer muted small">
      <Icon name="clock" size={16} />
      {formatMinutes(item.durationSec ?? 0)}
    </span>
  );
}

/**
 * The rest countdown between sets, kept at the bottom of the screen. It is worked out
 * from the stored end time, so it is right after the screen was locked.
 */
export function RestBar({ session, settings }: { session: WorkoutSession; settings: AppSettings }) {
  const endsAt = session.restTimerEndsAt;
  const now = useNow(endsAt !== undefined, 500);
  const remaining = restRemaining(endsAt, now);
  const alerted = useRef<number | null>(null);
  const sessionId = session.id ?? -1;

  useEffect(() => {
    if (endsAt === undefined || remaining > 0) return;
    if (alerted.current !== endsAt && now - endsAt < ALERT_GRACE_MS) {
      alerted.current = endsAt;
      if (settings.restTimerSound) playBeep();
      if (settings.restTimerVibrate) vibrate();
    }
    if (now - endsAt > REST_OVER_VISIBLE_MS) void clearRest(sessionId);
  }, [endsAt, remaining, now, settings.restTimerSound, settings.restTimerVibrate, sessionId]);

  if (endsAt === undefined) return null;
  const over = remaining === 0;
  return (
    <div className={over ? 'rest-bar rest-over' : 'rest-bar'} role="status">
      <span className="rest-text">
        <Icon name="clock" size={18} />
        {over ? 'Rest over: next set' : (
          <>
            Rest <strong role="timer">{formatClock(remaining)}</strong>
          </>
        )}
      </span>
      {!over && (
        <button type="button" className="btn btn-sm" onClick={() => void extendRest(sessionId, 30)}>
          +30 s
        </button>
      )}
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => void clearRest(sessionId)}>
        {over ? 'OK' : 'Skip'}
      </button>
    </div>
  );
}
