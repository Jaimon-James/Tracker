/**
 * Moves focus to the first of the given field ids that is on the page, e.g. after a
 * failed submit, and scrolls it into the middle of the screen.
 */
export function focusFirstInvalid(fieldIds: readonly string[]): void {
  for (const fieldId of fieldIds) {
    const element = document.getElementById(fieldId);
    if (!element) continue;
    element.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    return;
  }
}
