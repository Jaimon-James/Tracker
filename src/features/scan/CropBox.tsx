import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { dragCrop, type CropHandle } from './crop';
import type { CropRect } from './image';

const CORNERS: readonly { handle: Exclude<CropHandle, 'move'>; label: string }[] = [
  { handle: 'nw', label: 'Top-left corner' },
  { handle: 'ne', label: 'Top-right corner' },
  { handle: 'sw', label: 'Bottom-left corner' },
  { handle: 'se', label: 'Bottom-right corner' },
];

/** How far an arrow key moves a corner or the box, as a fraction of the photo. */
const KEY_STEP = 0.02;

interface DragState {
  handle: CropHandle;
  startX: number;
  startY: number;
  start: CropRect;
}

interface CropBoxProps {
  /** Object URL of the photo. */
  src: string;
  value: CropRect;
  onChange: (crop: CropRect) => void;
  onImageError: () => void;
}

/**
 * The photo with a box to drag around the nutrition table. Drag inside the box to
 * move it, or a corner to resize it; with a keyboard, focus a corner (or the box)
 * and use the arrow keys.
 */
export function CropBox({ src, value, onChange, onImageError }: CropBoxProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  // The dragged handle comes from data-handle, so one handler serves the box and corners.
  const startDrag = (event: PointerEvent<HTMLElement>) => {
    const handle = event.currentTarget.dataset.handle as CropHandle;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { handle, startX: event.clientX, startY: event.clientY, start: value };
  };

  const drag = (event: PointerEvent<HTMLElement>) => {
    const state = dragRef.current;
    const frame = frameRef.current;
    if (!state || !frame) return;
    const box = frame.getBoundingClientRect();
    onChange(
      dragCrop(
        state.start,
        state.handle,
        (event.clientX - state.startX) / box.width,
        (event.clientY - state.startY) / box.height,
      ),
    );
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const nudge = (handle: CropHandle) => (event: KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    onChange(dragCrop(value, handle, move[0], move[1]));
  };

  return (
    <div className="crop" ref={frameRef}>
      <img src={src} alt="Your photo" className="crop-image" draggable={false} onError={onImageError} />
      <div
        className="crop-box"
        role="group"
        aria-label="Crop area: drag to move, or use the arrow keys"
        tabIndex={0}
        style={{
          left: `${value.x * 100}%`,
          top: `${value.y * 100}%`,
          width: `${value.width * 100}%`,
          height: `${value.height * 100}%`,
        }}
        data-handle="move"
        onKeyDown={nudge('move')}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {CORNERS.map(({ handle, label }) => (
          <span
            key={handle}
            className={`crop-handle crop-handle-${handle}`}
            role="button"
            tabIndex={0}
            aria-label={`${label}: drag, or use the arrow keys`}
            data-handle={handle}
            onKeyDown={nudge(handle)}
            onPointerDown={startDrag}
            onPointerMove={drag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        ))}
      </div>
    </div>
  );
}
