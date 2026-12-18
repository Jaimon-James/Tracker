/*
 * End-of-rest alerts: a short beep and a vibration. Browsers only allow sound after
 * the user has tapped something, so primeSound() is called from a tap (e.g. when a set
 * is logged) and the beep can then play when the rest ends. Both are skipped quietly
 * where unsupported (iPhones don't vibrate from web apps).
 */

let audio: AudioContext | null = null;

/** Prepares sound playback; call from a tap or click. */
export function primeSound(): void {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    audio ??= new AudioCtor();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

/** Three short beeps. */
export function playBeep(): void {
  if (!audio) return;
  try {
    const start = audio.currentTime;
    for (let i = 0; i < 3; i += 1) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, start + i * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.3, start + i * 0.3 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.3 + 0.18);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start + i * 0.3);
      oscillator.stop(start + i * 0.3 + 0.2);
    }
  } catch {
    // No sound; the on-screen alert still shows.
  }
}

export function vibrate(): void {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // Not supported.
  }
}
