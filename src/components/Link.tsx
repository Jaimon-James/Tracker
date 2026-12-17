import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../app/router';

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** In-app path, e.g. "/weight/new". */
  to: string;
  replace?: boolean;
}

/**
 * A link to another screen of the app. Opened this way, the next screen's back
 * button returns here instead of jumping to a fixed screen.
 */
export function Link({ to, replace, onClick, ...anchorProps }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.defaultPrevented || event.button !== 0 || modified) return;
    event.preventDefault();
    navigate(to, { replace });
  };

  return <a {...anchorProps} href={`#${to}`} onClick={handleClick} />;
}
