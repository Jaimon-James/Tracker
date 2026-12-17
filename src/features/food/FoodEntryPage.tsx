import { useState } from 'react';
import { goBack, navigate } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { deleteFoodEntry, updateFoodEntry, useFoodEntry } from '../../db/foodLog';
import { useProduct } from '../../db/products';
import type { FoodLogEntry, Product, QuantityUnit } from '../../db/types';
import { formatLongDate, todayISO } from '../../lib/dates';
import {
  convertQuantity,
  loggableUnits,
  mealLabel,
  nutrientsForPortion,
  portionText,
  scaleNutrients,
} from '../../lib/portion';
import { servingText } from '../products/productText';
import { dayPath } from '../today/day';
import { PortionForm } from './PortionForm';

/** Edit or delete a logged food: #/food/<id>. */
export function FoodEntryPage({ entryId }: { entryId: number }) {
  const { entry, loaded } = useFoodEntry(entryId);
  const product = useProduct(entry?.productId ?? -1);
  // Set just before a delete, so the screen doesn't flash "not found" while it closes.
  const [closing, setClosing] = useState(false);

  if (closing || !loaded || (entry?.productId !== undefined && !product.loaded)) {
    return <PageHeader title="Edit food" backTo="/today" />;
  }
  if (!entry) {
    return (
      <>
        <PageHeader title="Edit food" backTo="/today" />
        <EmptyState
          icon="alert"
          title="Entry not found"
          action={
            <Link to="/today" className="btn btn-primary" replace>
              Go to Today
            </Link>
          }
        >
          It may have been deleted.
        </EmptyState>
      </>
    );
  }
  return (
    <FoodEntryEditor
      key={entryId}
      entry={entry}
      product={product.product}
      onDeleting={() => setClosing(true)}
    />
  );
}

function FoodEntryEditor({
  entry,
  product,
  onDeleting,
}: {
  entry: FoodLogEntry;
  product?: Product;
  onDeleting: () => void;
}) {
  const confirm = useConfirm();
  const today = todayISO();
  const id = entry.id ?? -1;

  // Same unit: scale what was logged. Another unit: work it out from the product.
  const units: QuantityUnit[] = product
    ? [...new Set<QuantityUnit>([entry.unit, ...loggableUnits(product)])]
    : [entry.unit];
  const compute = (quantity: number, unit: QuantityUnit) =>
    unit === entry.unit
      ? scaleNutrients(entry, quantity / entry.quantity)
      : product && nutrientsForPortion(product, quantity, unit);

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Delete this entry?',
      message: `${entry.productName} (${portionText(entry.quantity, entry.unit, entry.servingLabel)}) will be removed from ${mealLabel(entry.meal).toLowerCase()} on ${formatLongDate(entry.date)}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    onDeleting();
    await deleteFoodEntry(id);
    goBack(dayPath(entry.date, today));
  };

  return (
    <>
      <PageHeader
        title={entry.productName}
        subtitle={[entry.brand, `Logged ${portionText(entry.quantity, entry.unit, entry.servingLabel)}`].filter(Boolean).join(' · ')}
        backTo={dayPath(entry.date, today)}
      />
      {!product && entry.productId !== undefined && (
        <p className="notice notice-page">
          <Icon name="info" size={18} />
          <span>The product has been deleted, so this entry can only be changed in {entry.unit === 'serving' ? 'servings' : entry.unit}.</span>
        </p>
      )}
      <PortionForm
        units={units}
        servingDescription={product && (product.servingSize !== undefined || product.servingLabel) ? servingText(product) : entry.servingLabel}
        initial={{ date: entry.date, meal: entry.meal, quantity: entry.quantity, unit: entry.unit }}
        compute={compute}
        convert={(quantity, from, to) => (product ? convertQuantity(product, quantity, from, to) : undefined)}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await updateFoodEntry(id, input);
          if (input.date === entry.date) goBack(dayPath(entry.date, today));
          else navigate(dayPath(input.date, today), { replace: true });
        }}
      >
        <button type="button" className="btn btn-danger btn-block" onClick={() => void remove()}>
          <Icon name="trash" size={18} />
          Delete entry
        </button>
      </PortionForm>
    </>
  );
}
