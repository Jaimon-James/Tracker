import { useEffect, useState, type FormEvent } from 'react';
import { NumberField, TextField } from '../../components/fields';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { Segmented } from '../../components/Segmented';
import {
  addProduct,
  DuplicateProductError,
  findDuplicateProduct,
  updateProduct,
  type ProductInput,
} from '../../db/products';
import type { Product } from '../../db/types';
import type { NutrientKey } from '../scan/labelParser';
import {
  BRAND_MAX_LENGTH,
  invalidProductFieldIds,
  NAME_MAX_LENGTH,
  productFieldId,
  SERVING_LABEL_MAX_LENGTH,
  validateProductForm,
  type BasisChoice,
  type ProductField,
  type ProductFlags,
  type ProductFormErrors,
  type ProductFormValues,
} from './productForm';
import { CATEGORY_OPTIONS, NUTRIENT_INFO } from './productText';

const BASIS_OPTIONS = [
  { value: 'per100g', label: '100 g' },
  { value: 'per100ml', label: '100 ml' },
  { value: 'serving', label: '1 serving' },
] as const satisfies readonly { value: BasisChoice; label: string }[];

const SERVING_UNIT_OPTIONS = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
] as const satisfies readonly { value: 'g' | 'ml'; label: string }[];

const OPTIONAL_NUTRIENTS: readonly NutrientKey[] = ['carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg'];

interface ProductEditorProps {
  initialValues: ProductFormValues;
  source: ProductInput['source'];
  /** The product being edited; omitted when adding. */
  editing?: Product;
  /** Fields to highlight after a scan. Each clears once the field is edited. */
  flags?: ProductFlags;
  submitLabel: string;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

/** Name, category and nutrient values of a product, with validation and the duplicate check. */
export function ProductEditor({
  initialValues,
  source,
  editing,
  flags: initialFlags = {},
  submitLabel,
  onSaved,
  onCancel,
}: ProductEditorProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [flags, setFlags] = useState<ProductFlags>(initialFlags);
  const [duplicate, setDuplicate] = useState<Product | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  // Warn about a product with the same name and brand while typing.
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!values.name.trim()) {
        setDuplicate(null);
        return;
      }
      findDuplicateProduct(values.name, values.brand, editing?.id)
        .then((found) => {
          if (!cancelled) setDuplicate(found ?? null);
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [values.name, values.brand, editing?.id]);

  const setField = <K extends ProductField>(field: K, value: ProductFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    const clear = (current: Partial<Record<ProductField, string>>) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    };
    setErrors(clear);
    setFlags(clear);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving') return;

    const result = validateProductForm(values, source);
    if (!result.input) {
      setErrors(result.errors);
      focusFirstInvalid(invalidProductFieldIds(result.errors));
      return;
    }

    setStatus('saving');
    try {
      if (editing?.id !== undefined) {
        await updateProduct(editing.id, result.input);
        onSaved(editing.id);
      } else {
        onSaved(await addProduct(result.input));
      }
    } catch (error) {
      if (error instanceof DuplicateProductError) {
        setStatus('idle');
        setErrors({ name: `${error.message} Change the name or brand.` });
        focusFirstInvalid([productFieldId('name')]);
        return;
      }
      console.error('Could not save the product', error);
      setStatus('failed');
    }
  };

  const perServing = values.basis === 'serving';
  const nutrientField = (key: NutrientKey) => (
    <NumberField
      key={key}
      id={productFieldId(key)}
      label={NUTRIENT_INFO[key].label === 'of which sugars' ? 'Sugars' : NUTRIENT_INFO[key].label}
      suffix={NUTRIENT_INFO[key].unit}
      optional={OPTIONAL_NUTRIENTS.includes(key)}
      value={values[key]}
      onChange={(value) => setField(key, value)}
      error={errors[key]}
      flag={flags[key]}
    />
  );

  return (
    <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
      <section className="card form" aria-labelledby="product-about-title">
        <h2 className="card-title" id="product-about-title">
          Product
        </h2>
        <TextField
          id={productFieldId('name')}
          label="Name"
          value={values.name}
          onChange={(value) => setField('name', value)}
          maxLength={NAME_MAX_LENGTH}
          placeholder="For example: Rolled oats"
          error={errors.name}
        />
        <TextField
          id={productFieldId('brand')}
          label="Brand"
          optional
          value={values.brand}
          onChange={(value) => setField('brand', value)}
          maxLength={BRAND_MAX_LENGTH}
          error={errors.brand}
        />
        {duplicate && !errors.name && (
          <p className="notice notice-warning" role="status">
            <Icon name="alert" size={18} />
            <span>
              You already have “{duplicate.name}”{duplicate.brand ? ` by ${duplicate.brand}` : ''}.
              Change the name or brand, or{' '}
              <Link to={`/products/${duplicate.id}`}>open the saved one</Link>.
            </span>
          </p>
        )}
        <div className="field">
          <p className="field-label" id="product-category-label">
            Category
          </p>
          <Segmented
            labelledBy="product-category-label"
            value={values.category}
            options={CATEGORY_OPTIONS}
            onChange={(category) => setField('category', category)}
          />
        </div>
      </section>

      <section className="card form" aria-labelledby="product-values-title">
        <h2 className="card-title" id="product-values-title">
          Nutrition values
        </h2>
        <div className={flags.basis ? 'field field-flagged' : 'field'}>
          <p className="field-label" id="product-basis-label">
            Values are per
          </p>
          <Segmented
            labelledBy="product-basis-label"
            value={values.basis}
            options={BASIS_OPTIONS}
            onChange={(basis) => setField('basis', basis)}
          />
          {flags.basis && (
            <p className="field-flag">
              <Icon name="info" size={16} />
              <span>{flags.basis}</span>
            </p>
          )}
        </div>

        <div className="form-row">
          <NumberField
            id={productFieldId('servingSize')}
            label="Serving size"
            optional
            suffix={values.servingUnit}
            value={values.servingSize}
            onChange={(value) => setField('servingSize', value)}
            error={errors.servingSize}
          />
          <div className="field form-row-unit">
            <p className="field-label" id="product-serving-unit-label">
              Unit
            </p>
            <Segmented
              labelledBy="product-serving-unit-label"
              value={values.servingUnit}
              options={SERVING_UNIT_OPTIONS}
              onChange={(unit) => setField('servingUnit', unit)}
            />
          </div>
        </div>
        <TextField
          id={productFieldId('servingLabel')}
          label="Serving description"
          optional
          value={values.servingLabel}
          onChange={(value) => setField('servingLabel', value)}
          maxLength={SERVING_LABEL_MAX_LENGTH}
          placeholder="For example: 1 scoop, 2 biscuits"
          hint={
            perServing
              ? 'The values below are for one serving. With a size, you can also log grams.'
              : 'With a serving size, you can log this product in servings as well as grams.'
          }
          error={errors.servingLabel}
        />

        <div className="form-grid">
          {(['kcal', 'proteinG', 'carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg'] as const).map(
            nutrientField,
          )}
        </div>
        <p className="muted small form-note">
          Label shows only kJ? Divide by 4.184 for kcal. Shows salt instead of sodium? Sodium
          in mg is salt in g × 400.
        </p>
      </section>

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The product could not be saved. Please try again.
        </p>
      )}

      <div className="sticky-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
