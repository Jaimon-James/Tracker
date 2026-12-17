import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export interface SwipeAction {
  label: string;
  icon: IconName;
  onSelect: () => void;
  tone?: 'danger';
}

interface SwipeRowProps {
  /** The row itself, usually a link that opens the item (the accessible way to act on it). */
  children: ReactNode;
  /** Revealed by swiping the row to the left. */
  actions: readonly SwipeAction[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Width of each revealed action button, in px. */
const ACTION_WIDTH = 76;
/** Movement before a press becomes a swipe (or a scroll), in px. */
const SLOP = 10;

interface Gesture {
  startX: number;
  startY: number;
  base: number;
  swiping: boolean;
}

/**
 * A list row that slides left to reveal actions such as Edit and Delete. Vertical
 * movement scrolls the page as usual. While open, a tap on the row closes it. The
 * same actions are available on the screen the row opens.
 */
export function SwipeRow({ children, actions, open, onOpenChange }: SwipeRowProps) {
  const [dragX, setDragX] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const swallowClick = useRef(false);
  const width = actions.length * ACTION_WIDTH;
  const offset = dragX ?? (open ? -width : 0);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // A swipe may end without a click (when the pointer was captured), so the flag
    // from the previous gesture must not swallow this one.
    swallowClick.current = false;
    gesture.current = {
      startX: event.clientX,
      startY: event.clientY,
      base: open ? -width : 0,
      swiping: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (!current.swiping) {
      if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null; // a scroll
        return;
      }
      if (Math.abs(dx) <= SLOP) return;
      current.swiping = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDragX(Math.min(0, Math.max(-width, current.base + dx)));
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    gesture.current = null;
    if (!current?.swiping) return;
    swallowClick.current = true;
    const finalX = Math.min(0, Math.max(-width, current.base + (event.clientX - current.startX)));
    setDragX(null);
    onOpenChange(finalX < -width / 2);
  };

  // A swipe, or a tap on an open row, must not also open the item.
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (swallowClick.current || open) {
      event.preventDefault();
      event.stopPropagation();
      if (!swallowClick.current) onOpenChange(false);
    }
    swallowClick.current = false;
  };

  return (
    <div className="swipe-row">
      <div className="swipe-actions" aria-hidden={!open} style={{ width }}>
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className={action.tone === 'danger' ? 'swipe-action swipe-action-danger' : 'swipe-action'}
            tabIndex={open ? 0 : -1}
            onClick={() => {
              onOpenChange(false);
              action.onSelect();
            }}
          >
            <Icon name={action.icon} size={20} />
            <span>{action.label}</span>
          </button>
        ))}
      </div>
      <div
        className={dragX === null ? 'swipe-content swipe-settle' : 'swipe-content'}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {children}
      </div>
    </div>
  );
}
