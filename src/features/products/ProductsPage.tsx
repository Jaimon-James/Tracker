import { useMemo } from 'react';
import { navigate, useRoute } from '../../app/router';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { Segmented } from '../../components/Segmented';
import { filterProducts, useProducts, type ProductSort } from '../../db/products';
import type { Product, ProductCategory } from '../../db/types';
import { categoryLabel, productSummary } from './productText';

const CATEGORY_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'food', label: 'Food' },
  { value: 'drink', label: 'Drinks' },
  { value: 'supplement', label: 'Supplements' },
] as const satisfies readonly { value: ProductCategory | 'all'; label: string }[];

const SORTS: readonly { value: ProductSort; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'za', label: 'Z–A' },
  { value: 'newest', label: 'Newest first' },
];

type CategoryFilter = (typeof CATEGORY_FILTERS)[number]['value'];

/**
 * The product database. Search, category and sort live in the URL
 * (#/products?q=oat&category=food), so returning from a product shows the same list.
 */
export function ProductsPage() {
  const { query } = useRoute();
  const products = useProducts();

  const search = query.get('q') ?? '';
  const categoryParam = query.get('category');
  const category: CategoryFilter =
    CATEGORY_FILTERS.find((option) => option.value === categoryParam)?.value ?? 'all';
  const sortParam = query.get('sort');
  const sort: ProductSort = SORTS.find((option) => option.value === sortParam)?.value ?? 'az';

  const shown = useMemo(
    () => (products ? filterProducts(products, { query: search, category, sort }) : []),
    [products, search, category, sort],
  );

  const setParam = (key: string, value: string, defaultValue: string) => {
    const params = new URLSearchParams(query);
    if (value === defaultValue) params.delete(key);
    else params.set(key, value);
    const text = params.toString();
    navigate(text ? `/products?${text}` : '/products', { replace: true });
  };

  const addButton = (
    <Link to="/products/add" className="btn btn-primary btn-sm">
      <Icon name="plus" size={18} />
      Add
    </Link>
  );

  if (products === undefined) return <PageHeader title="Products" />;

  if (products.length === 0) {
    return (
      <>
        <PageHeader title="Products" />
        <EmptyState
          icon="package"
          title="No products yet"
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
          Save a product once, by scanning its nutrition label or typing the values, and log
          it whenever you eat it.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.length} saved`}
        actions={addButton}
      />

      <div className="list-tools">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            className="input"
            aria-label="Search products"
            placeholder="Search by name or brand"
            value={search}
            onChange={(event) => setParam('q', event.target.value, '')}
            enterKeyHint="search"
          />
        </div>
        <p className="visually-hidden" id="products-category-label">
          Category
        </p>
        <Segmented
          labelledBy="products-category-label"
          value={category}
          options={CATEGORY_FILTERS}
          onChange={(value) => setParam('category', value, 'all')}
        />
        <div className="sort-row">
          <p className="muted small" role="status">
            {shown.length === products.length
              ? `${shown.length} ${shown.length === 1 ? 'product' : 'products'}`
              : `${shown.length} of ${products.length}`}
          </p>
          <label className="sort-select">
            <span>Sort</span>
            <select value={sort} onChange={(event) => setParam('sort', event.target.value, 'az')}>
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="search" title="No matches">
          {search ? `No products match “${search}”.` : 'No products in this category yet.'}
        </EmptyState>
      ) : (
        <ul className="list card" aria-label="Products">
          {shown.map((product) => (
            <ProductRow key={product.id} product={product} />
          ))}
        </ul>
      )}
    </>
  );
}

function ProductRow({ product }: { product: Product }) {
  return (
    <li>
      <Link to={`/products/${product.id}`} className="list-row">
        <span className="list-row-main">
          <span className="list-row-title">{product.name}</span>
          <span className="list-row-sub">
            {[product.brand, categoryLabel(product.category)].filter(Boolean).join(' · ')}
          </span>
          <span className="list-row-sub">{productSummary(product)}</span>
        </span>
        <Icon name="chevronRight" size={18} className="list-row-chevron" />
      </Link>
    </li>
  );
}
