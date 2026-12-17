import { useEffect, useState } from 'react';
import { goBack, navigate } from '../../app/router';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { copyName, useProduct } from '../../db/products';
import { ProductEditor } from './ProductEditor';
import { EMPTY_PRODUCT_FORM, productToFormValues } from './productForm';

/** Opens the saved product in place of the form, so Back returns to the list. */
const showProduct = (id: number) => navigate(`/products/${id}`, { replace: true });

export function ProductNotFound({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} backTo="/products" />
      <EmptyState
        icon="alert"
        title="Product not found"
        action={
          <Link to="/products" className="btn btn-primary" replace>
            Go to products
          </Link>
        }
      >
        It may have been deleted.
      </EmptyState>
    </>
  );
}

/** A new product typed in by hand, or a copy of one (?from=<id>). */
export function ProductNewPage({ copyOf }: { copyOf?: number }) {
  if (copyOf !== undefined) return <ProductCopyPage sourceId={copyOf} />;
  return (
    <>
      <PageHeader title="New product" backTo="/products" />
      <ProductEditor
        initialValues={EMPTY_PRODUCT_FORM}
        source="manual"
        submitLabel="Save product"
        onSaved={showProduct}
        onCancel={() => goBack('/products')}
      />
    </>
  );
}

function ProductCopyPage({ sourceId }: { sourceId: number }) {
  const { product, loaded } = useProduct(sourceId);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    copyName(product.name, product.brand)
      .then((free) => {
        if (!cancelled) setName(free);
      })
      .catch(() => {
        if (!cancelled) setName(`${product.name} (copy)`);
      });
    return () => {
      cancelled = true;
    };
  }, [product]);

  if (loaded && !product) return <ProductNotFound title="Duplicate product" />;
  if (!product || name === null) return <PageHeader title="Duplicate product" backTo="/products" />;

  return (
    <>
      <PageHeader title="Duplicate product" backTo={`/products/${sourceId}`} />
      <p className="notice notice-page">
        <Icon name="copy" size={18} />
        <span>
          A copy of “{product.name}”. Change what differs, such as the name or the values, then
          save it as a new product.
        </span>
      </p>
      <ProductEditor
        key={product.id}
        initialValues={{ ...productToFormValues(product), name }}
        source="manual"
        submitLabel="Save copy"
        onSaved={showProduct}
        onCancel={() => goBack(`/products/${sourceId}`)}
      />
    </>
  );
}

export function ProductEditPage({ productId }: { productId: number }) {
  const { product, loaded } = useProduct(productId);
  if (!loaded) return <PageHeader title="Edit product" backTo={`/products/${productId}`} />;
  if (!product) return <ProductNotFound title="Edit product" />;
  return (
    <>
      <PageHeader title="Edit product" backTo={`/products/${productId}`} />
      <ProductEditor
        key={product.id}
        initialValues={productToFormValues(product)}
        editing={product}
        source={product.source}
        submitLabel="Save changes"
        onSaved={() => goBack(`/products/${productId}`)}
        onCancel={() => goBack(`/products/${productId}`)}
      />
    </>
  );
}
