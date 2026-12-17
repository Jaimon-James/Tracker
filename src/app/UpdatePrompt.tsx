import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { setServiceWorkerRegistration } from './serviceWorker';

const ONE_HOUR = 60 * 60 * 1000;
/** The "ready to work offline" notice is only information, so it closes itself. */
const OFFLINE_NOTICE_MS = 8000;

/**
 * Registers the service worker and shows a small prompt when a new version has been
 * downloaded. The update is applied only when the user taps "Update", so nothing
 * they are typing is lost.
 *
 * `holdOfflineNotice` keeps the one-off "ready to work offline" message back, e.g.
 * during first-launch setup, where it would cover the form; it shows afterwards, for
 * a few seconds.
 */
export function UpdatePrompt({ holdOfflineNotice = false }: { holdOfflineNotice?: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_scriptUrl, registration) {
      if (!registration) return;
      setServiceWorkerRegistration(registration);
      // Look for a new version every hour while the app stays open.
      window.setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => undefined);
      }, ONE_HOUR);
    },
    onRegisterError(error) {
      console.error('Service worker registration failed', error);
    },
  });

  const showingOfflineNotice = offlineReady && !holdOfflineNotice && !needRefresh;
  useEffect(() => {
    if (!showingOfflineNotice) return;
    const timer = window.setTimeout(() => setOfflineReady(false), OFFLINE_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [showingOfflineNotice, setOfflineReady]);

  if (!needRefresh && !showingOfflineNotice) return null;

  const close = () => {
    setNeedRefresh(false);
    setOfflineReady(false);
  };

  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-text">
        {needRefresh ? 'A new version of Tracker is ready.' : 'Tracker is ready to work offline.'}
      </span>
      {needRefresh && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => void updateServiceWorker(true)}
        >
          Update
        </button>
      )}
      <button type="button" className="btn btn-ghost btn-sm" onClick={close}>
        {needRefresh ? 'Later' : 'OK'}
      </button>
    </div>
  );
}
