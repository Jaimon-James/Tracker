interface ChipOption<T extends string> {
  value: T;
  label: string;
}

interface ChipsProps<T extends string> {
  options: readonly ChipOption<T>[];
  /** The selected option; omit for one-off actions such as "100 g". */
  value?: T;
  /** Several selected options (multi-select), e.g. the day's body parts. */
  values?: readonly T[];
  onSelect: (value: T) => void;
  /** id of the element that labels the group. */
  labelledBy: string;
}

/**
 * A wrapping row of pill buttons: a single choice (`value`), several (`values`, each
 * tap toggles), or quick actions (neither).
 */
export function Chips<T extends string>({ options, value, values, onSelect, labelledBy }: ChipsProps<T>) {
  const pressed = (option: T) =>
    values !== undefined ? values.includes(option) : value === undefined ? undefined : option === value;
  return (
    <div className="chips" role="group" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="chip"
          aria-pressed={pressed(option.value)}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
