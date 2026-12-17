interface ProgressRingProps {
  /** Amount so far, e.g. calories eaten. */
  value: number;
  goal: number;
  /** Text in the middle, e.g. "1,488". */
  centre: string;
  /** Small text under the centre, e.g. "kcal". */
  unit: string;
  /** Accessible description, e.g. "1,488 of 2,000 kcal". */
  label: string;
  size?: number;
}

/** A circular progress indicator; turns amber once the goal is passed. */
export function ProgressRing({ value, goal, centre, unit, label, size = 112 }: ProgressRingProps) {
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = goal > 0 ? Math.min(value / goal, 1) : 0;
  const over = goal > 0 && value > goal;

  return (
    <div
      className={over ? 'ring ring-over' : 'ring'}
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring-centre" aria-hidden="true">
        <span className="ring-number">{centre}</span>
        <span className="ring-unit">{unit}</span>
      </span>
    </div>
  );
}
