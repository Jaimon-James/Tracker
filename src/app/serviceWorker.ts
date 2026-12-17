/**
 * Holds the service-worker registration so Settings can check for a new version.
 * The registration itself happens in UpdatePrompt (vite-plugin-pwa's useRegisterSW).
 */
let registration: ServiceWorkerRegistration | undefined;

export function setServiceWorkerRegistration(value: ServiceWorkerRegistration): void {
  registration = value;
}

export type UpdateCheckResult = 'update-found' | 'up-to-date' | 'unavailable' | 'offline';

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  if (!registration) return 'unavailable';
  if (!navigator.onLine) return 'offline';
  await registration.update();
  return registration.installing || registration.waiting ? 'update-found' : 'up-to-date';
}
