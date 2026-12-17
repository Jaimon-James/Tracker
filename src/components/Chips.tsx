interface ChipOption<T extends string> {
  value: T;
  label: string;
}

interface ChipsProps<T extends string> {
  options: readonly ChipOption<T>[];
  /** The selected option; omit for one-off actions such as "100 g". */
  value?: T;
  onSelect: (value: T) => void;
  /** id of the element that labels the group. */
  labelledBy: string;
}

/** A wrapping row of pill buttons: a choice (with `value`) or quick actions (without). */
export function Chips<T extends string>({ options, value, onSelect, labelledBy }: ChipsProps<T>) {
  return (
    <div className="chips" role="group" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="chip"
          aria-pressed={value === undefined ? undefined : option.value === value}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
