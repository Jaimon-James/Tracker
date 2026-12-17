interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** id of the element that labels the group. */
  labelledBy: string;
}

/** A row of mutually exclusive buttons, e.g. System / Light / Dark. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  labelledBy,
}: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
