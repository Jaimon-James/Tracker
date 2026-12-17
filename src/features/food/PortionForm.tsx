import { useState, type FormEvent, type ReactNode } from 'react';
import { Chips } from '../../components/Chips';
import { DateField, NumberField } from '../../components/fields';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import type { FoodLogInput } from '../../db/foodLog';
import type { ISODate, MealType, Nutrients, QuantityUnit } from '../../db/types';
import { isISODate, todayISO } from '../../lib/dates';
import { MEALS } from '../../lib/portion';
import { formatDecimal } from '../../lib/units';
import { checkNumber } from '../../lib/validation';

const UNIT_LABELS: Record<QuantityUnit, string> = { g: 'Grams', ml: 'Millilitres', serving: 'Servings' };

const QUICK_AMOUNTS: Record<'weight' | 'serving', readonly { value: string; label: string }[]> = {
  weight: ['50', '100', '150', '200', '250'].map((value) => ({ value, label: value })),
  serving: [
    { value: '0.5', label: '½' },
    { value: '1', label: '1' },
    { value: '1.5', label: '1½' },
    { value: '2', label: '2' },
    { value: '3', label: '3' },
  ],
};

type PortionField = 'amount' | 'date';

interface PortionFormProps {
  /** Units this food can be logged in; the first is shown first. */
  units: readonly QuantityUnit[];
  /** What one serving is, e.g. "1 cup (40 g)", shown when logging servings. */
  servingDescription?: string;
  initial: FoodLogInput;
  /** The nutrients in an amount, or undefined when they can't be worked out. */
  compute: (quantity: number, unit: QuantityUnit) => Nutrients | undefined;
  /** The same amount in another unit, when it can be converted. */
  convert: (quantity: number, from: QuantityUnit, to: QuantityUnit) => number | undefined;
  submitLabel: string;
  onSubmit: (input: FoodLogInput) => Promise<void>;
  autoFocusAmount?: boolean;
  /** Shown under the save button, e.g. a delete button. */
  children?: ReactNode;
}

/** How much was eaten, in which meal and on which day, with a live nutrient preview. */
export function PortionForm({
  units,
  servingDescription,
  initial,
  compute,
  convert,
  submitLabel,
  onSubmit,
  autoFocusAmount,
  children,
}: PortionFormProps) {
  const [amount, setAmount] = useState(formatAmount(initial.quantity));
  const [unit, setUnit] = useState<QuantityUnit>(initial.unit);
  const [meal, setMeal] = useState<MealType>(initial.meal);
  const [date, setDate] = useState<ISODate>(initial.date);
  const [errors, setErrors] = useState<Partial<Record<PortionField, string>>>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');
  const today = todayISO();

  const amountCheck = checkNumber(amount, {
    name: 'amount',
    min: 0,
    max: unit === 'serving' ? 50 : 5000,
    unit: unit === 'serving' ? 'servings' : unit,
    required: true,
    requiredMessage: 'Enter how much you had.',
  });
  const quantity = amountCheck.value;
  const preview = quantity !== undefined && quantity > 0 ? compute(quantity, unit) : undefined;

  const changeAmount = (value: string) => {
    setAmount(value);
    setErrors((current) => ({ ...current, amount: undefined }));
  };

  const changeUnit = (next: QuantityUnit) => {
    // Keep the same portion: 1 serving of a 40 g cup becomes 40 g.
    const converted = quantity !== undefined ? convert(quantity, unit, next) : undefined;
    if (converted !== undefined) setAmount(formatAmount(converted));
    setUnit(next);
    setErrors((current) => ({ ...current, amount: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving') return;
    const nextErrors: Partial<Record<PortionField, string>> = {};
    if (amountCheck.error) nextErrors.amount = amountCheck.error;
    else if (quantity === 0) nextErrors.amount = 'The amount must be more than 0.';
    if (!isISODate(date)) nextErrors.date = 'Choose a date.';
    else if (date > today) nextErrors.date = "Food can't be logged for a future date.";
    if (nextErrors.amount || nextErrors.date || quantity === undefined) {
      setErrors(nextErrors);
      focusFirstInvalid(
        (['amount', 'date'] as const).filter((field) => nextErrors[field]).map((field) => `portion-${field}`),
      );
      return;
    }
    setStatus('saving');
    try {
      await onSubmit({ date, meal, quantity, unit });
    } catch (error) {
      console.error('Could not save the food', error);
      setStatus('failed');
    }
  };

  const unitSuffix = unit === 'serving' ? (quantity === 1 ? 'serving' : 'servings') : unit;

  return (
    <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
      <section className="card form" aria-label="Amount">
        {units.length > 1 && (
          <div className="field">
            <p className="field-label" id="portion-unit-label">
              Measure in
            </p>
            <Segmented
              labelledBy="portion-unit-label"
              value={unit}
              options={units.map((value) => ({ value, label: UNIT_LABELS[value] }))}
              onChange={changeUnit}
            />
          </div>
        )}
        <div>
          <NumberField
            id="portion-amount"
            label="Amount"
            suffix={unitSuffix}
            value={amount}
            onChange={changeAmount}
            autoFocus={autoFocusAmount}
            hint={unit === 'serving' && servingDescription ? `1 serving = ${servingDescription}` : undefined}
            error={errors.amount}
          />
          <p className="visually-hidden" id="portion-quick-label">
            Quick amounts
          </p>
          <Chips
            labelledBy="portion-quick-label"
            options={QUICK_AMOUNTS[unit === 'serving' ? 'serving' : 'weight']}
            onSelect={changeAmount}
          />
        </div>
        <Preview nutrients={preview} />
      </section>

      <section className="card form" aria-label="Meal and day">
        <div className="field">
          <p className="field-label" id="portion-meal-label">
            Meal
          </p>
          <Chips labelledBy="portion-meal-label" options={MEALS} value={meal} onSelect={setMeal} />
        </div>
        <DateField
          id="portion-date"
          label="Day"
          value={date}
          max={today}
          onChange={(value) => {
            setDate(value);
            setErrors((current) => ({ ...current, date: undefined }));
          }}
          error={errors.date}
        />
      </section>

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          That didn't work. Please try again.
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={status === 'saving'}>
        {status === 'saving' ? 'Saving…' : submitLabel}
      </button>
      {children}
    </form>
  );
}

function formatAmount(quantity: number): string {
  return String(Math.round(quantity * 100) / 100);
}

/** Calories, protein, carbs and fat in the amount entered. */
function Preview({ nutrients }: { nutrients: Nutrients | undefined }) {
  const items: { label: string; value?: number; unit: string }[] = [
    { label: 'Energy', value: nutrients?.kcal, unit: 'kcal' },
    { label: 'Protein', value: nutrients?.proteinG, unit: 'g' },
    { label: 'Carbs', value: nutrients?.carbsG, unit: 'g' },
    { label: 'Fat', value: nutrients?.fatG, unit: 'g' },
  ];
  return (
    <dl className="portion-preview" aria-live="polite">
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>
            {item.value === undefined
              ? '–'
              : `${formatDecimal(item.unit === 'kcal' ? Math.round(item.value) : item.value)} ${item.unit}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}
