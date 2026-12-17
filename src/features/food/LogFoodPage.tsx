import { useEffect, useMemo, useState } from 'react';
import { goBack, navigate, useRoute } from '../../app/router';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { lastPortion, logFood, useQuickProducts, type FoodLogInput } from '../../db/foodLog';
import { filterProducts, getProduct, useProducts } from '../../db/products';
import type { MealType, Product } from '../../db/types';
import { todayISO } from '../../lib/dates';
import {
  convertQuantity,
  defaultPortion,
  loggableUnits,
  mealForTime,
  mealLabel,
  nutrientsForPortion,
  type Portion,
} from '../../lib/portion';
import { productSummary, servingText } from '../products/productText';
import { dayFromQuery, dayPath, dayTitle, mealFromQuery } from '../today/day';
import { PortionForm } from './PortionForm';

/** How many recent and frequent products to offer. */
const QUICK_COUNT = 6;
/** Search results shown at once; typing more narrows them. */
const RESULT_LIMIT = 40;

interface Chosen {
  product: Product;
  portion: Portion;
}

/**
 * Log food: pick a product (search, recent or frequent), then say how much. Opened
 * from Today with the day and meal in the URL: #/log?date=2026-12-16&meal=lunch.
 * With ?product=<id> it starts at the amount step (from a product's screen).
 */
export function LogFoodPage() {
  const { query } = useRoute();
  const today = todayISO();
  const date = dayFromQuery(query.get('date'), today);
  const [initialMeal] = useState<MealType>(() => mealFromQuery(query.get('meal')) ?? mealForTime(new Date()));
  const productParam = query.get('product');
  const products = useProducts();
  const quick = useQuickProducts(QUICK_COUNT);
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Chosen | null>(null);

  const choose = async (product: Product) => {
    const last = product.id === undefined ? undefined : await lastPortion(product.id).catch(() => undefined);
    setChosen({ product, portion: defaultPortion(product, last) });
  };

  // ?product=<id>: go straight to the amount step (once; later database changes don't
  // reset what is being typed).
  const preselectedId =
    productParam && products?.some((product) => product.id === Number(productParam))
      ? Number(productParam)
      : undefined;
  useEffect(() => {
    if (preselectedId === undefined) return;
    let cancelled = false;
    void Promise.all([getProduct(preselectedId), lastPortion(preselectedId).catch(() => undefined)]).then(
      ([product, last]) => {
        if (cancelled || !product) return;
        setChosen((current) => current ?? { product, portion: defaultPortion(product, last) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [preselectedId]);

  const results = useMemo(
    () => (products && search.trim() ? filterProducts(products, { query: search }).slice(0, RESULT_LIMIT) : []),
    [products, search],
  );

  const finish = (input: FoodLogInput) => {
    // Opened from Today: step back to it. Otherwise (from a product, or for another day)
    // show the day the food went to in place of this screen.
    if (input.date === date && preselectedId === undefined) goBack(dayPath(date, today));
    else navigate(dayPath(input.date, today), { replace: true });
  };

  if (chosen) {
    const { product, portion } = chosen;
    return (
      <>
        <PageHeader
          title={product.name}
          subtitle={[product.brand, productSummary(product)].filter(Boolean).join(' · ')}
          onBack={preselectedId !== undefined ? undefined : () => setChosen(null)}
          backTo={preselectedId !== undefined ? dayPath(date, today) : undefined}
        />
        <PortionForm
          key={product.id}
          units={loggableUnits(product)}
          servingDescription={product.servingSize !== undefined || product.servingLabel ? servingText(product) : undefined}
          initial={{ date, meal: initialMeal, quantity: portion.quantity, unit: portion.unit }}
          compute={(quantity, unit) => nutrientsForPortion(product, quantity, unit)}
          convert={(quantity, from, to) => convertQuantity(product, quantity, from, to)}
          submitLabel="Log food"
          autoFocusAmount
          onSubmit={async (input) => {
            if (product.id === undefined) return;
            await logFood(product.id, input);
            finish(input);
          }}
        />
      </>
    );
  }

  const subtitle = `${mealLabel(initialMeal)} · ${dayTitle(date, today)}`;

  // Loading, or about to show the amount step for ?product=<id>.
  if (products === undefined || preselectedId !== undefined) {
    return <PageHeader title="Log food" subtitle={subtitle} backTo={dayPath(date, today)} />;
  }

  if (products.length === 0) {
    return (
      <>
        <PageHeader title="Log food" subtitle={subtitle} backTo={dayPath(date, today)} />
        <EmptyState
          icon="package"
          title="Add your first product"
          action={
            <div className="button-row button-row-center">
              <Link to="/products/scan" className="btn btn-primary">
                <Icon name="camera" size={18} />
                Scan a label
              </Link>
              <Link to="/products/new" className="btn">
                <Icon name="edit" size={18} />
                Enter by hand
              </Link>
            </div>
          }
        >
          Food is logged from your products. Save a product once, then log it in a few taps.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Log food" subtitle={subtitle} backTo={dayPath(date, today)} />
      <div className="search-field list-tools">
        <Icon name="search" size={18} />
        <input
          type="search"
          className="input"
          aria-label="Search your products"
          placeholder="Search your products"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          enterKeyHint="search"
          autoComplete="off"
        />
      </div>

      {search.trim() ? (
        results.length > 0 ? (
          <ProductPicker title={`${results.length === RESULT_LIMIT ? `First ${RESULT_LIMIT}` : results.length} matching`} products={results} onPick={choose} />
        ) : (
          <EmptyState icon="search" title="No matches">
            No product matches “{search.trim()}”.
          </EmptyState>
        )
      ) : (
        <>
          {quick && quick.recent.length > 0 && <ProductPicker title="Recent" products={quick.recent} onPick={choose} />}
          {quick && quick.frequent.length > 0 && <ProductPicker title="Frequent" products={quick.frequent} onPick={choose} />}
          <ProductPicker title="All products" products={filterProducts(products)} onPick={choose} />
        </>
      )}

      <p className="muted small center">
        Not in your products?{' '}
        <Link to="/products/scan">Scan a label</Link> or <Link to="/products/new">add one by hand</Link>.
      </p>
    </>
  );
}

function ProductPicker({
  title,
  products,
  onPick,
}: {
  title: string;
  products: readonly Product[];
  onPick: (product: Product) => void;
}) {
  const id = `picker-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section aria-labelledby={id}>
      <h2 className="section-title" id={id}>
        {title}
      </h2>
      <ul className="list card">
        {products.map((product) => (
          <li key={product.id}>
            <button type="button" className="list-row" onClick={() => onPick(product)}>
              <span className="list-row-main">
                <span className="list-row-title">{product.name}</span>
                <span className="list-row-sub">
                  {[product.brand, productSummary(product)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Icon name="plus" size={20} className="list-row-chevron" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
