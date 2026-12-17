import { useState } from 'react';
import { goBack } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { deleteProduct, useProduct } from '../../db/products';
import type { Product } from '../../db/types';
import { formatLongDate, toISODate, todayISO } from '../../lib/dates';
import type { NutrientKey } from '../scan/labelParser';
import { logPath } from '../today/day';
import { ProductNotFound } from './ProductEditorPages';
import { NUTRIENT_FIELDS } from './productForm';
import {
  basisText,
  categoryLabel,
  formatNutrient,
  NUTRIENT_INFO,
  perServing,
  servingText,
} from './productText';

export function ProductDetailPage({ productId }: { productId: number }) {
  const { product, loaded } = useProduct(productId);
  const confirm = useConfirm();
  const [status, setStatus] = useState<'idle' | 'deleting' | 'failed'>('idle');

  // After a delete the product is gone; show nothing while the screen closes.
  if (status === 'deleting') return <PageHeader title="" backTo="/products" />;
  if (!loaded) return <PageHeader title="Product" backTo="/products" />;
  if (!product) return <ProductNotFound title="Product" />;

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Delete this product?',
      message: `“${product.name}” will be removed from your products. Food you have already logged with it stays in your diary.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    setStatus('deleting');
    try {
      await deleteProduct(productId);
      goBack('/products');
    } catch (error) {
      console.error('Could not delete the product', error);
      setStatus('failed');
    }
  };

  return (
    <>
      <PageHeader
        title={product.name}
        subtitle={[product.brand, categoryLabel(product.category)].filter(Boolean).join(' · ')}
        backTo="/products"
      />

      <section className="card" aria-labelledby="nutrition-title">
        <h2 className="card-title" id="nutrition-title">
          Nutrition
        </h2>
        <NutritionTable product={product} />
      </section>

      <section className="card" aria-label="Details">
        <dl className="details">
          {(product.servingSize !== undefined || product.servingLabel) && (
            <div>
              <dt>Serving</dt>
              <dd>{servingText(product)}</dd>
            </div>
          )}
          <div>
            <dt>Added</dt>
            <dd>{formatLongDate(toISODate(new Date(product.createdAt)))}</dd>
          </div>
          <div>
            <dt>Values from</dt>
            <dd>{product.source === 'scan' ? 'A scanned label' : 'Typed in'}</dd>
          </div>
        </dl>
      </section>

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The product could not be deleted. Please try again.
        </p>
      )}

      <div className="stack">
        <Link to={logPath(todayISO(), todayISO(), { product: productId })} className="btn btn-primary btn-block">
          <Icon name="plus" size={18} />
          Log this food
        </Link>
        <Link to={`/products/${productId}/edit`} className="btn btn-block">
          <Icon name="edit" size={18} />
          Edit
        </Link>
        <Link to={`/products/new?from=${productId}`} className="btn btn-block">
          <Icon name="copy" size={18} />
          Duplicate
        </Link>
        <button type="button" className="btn btn-danger btn-block" onClick={() => void remove()}>
          <Icon name="trash" size={18} />
          Delete
        </button>
      </div>
    </>
  );
}

function NutritionTable({ product }: { product: Product }) {
  const serving = perServing(product);
  const cell = (key: NutrientKey, values: Partial<Record<NutrientKey, number>>) => {
    const value = values[key];
    return value === undefined ? <span className="muted">–</span> : formatNutrient(key, value);
  };
  return (
    <table className="nutrition-table">
      <thead>
        <tr>
          <th scope="col">
            <span className="visually-hidden">Nutrient</span>
          </th>
          <th scope="col">{basisText(product)}</th>
          {serving && <th scope="col">per {servingText(product)}</th>}
        </tr>
      </thead>
      <tbody>
        {NUTRIENT_FIELDS.map((key) => (
          <tr key={key} className={key === 'sugarsG' ? 'nutrition-sub' : undefined}>
            <th scope="row">{NUTRIENT_INFO[key].label}</th>
            <td>{cell(key, product)}</td>
            {serving && <td>{cell(key, serving)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
