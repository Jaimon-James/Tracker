import { ComingSoon } from '../../components/ComingSoon';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';

export function ProductsPage() {
  return (
    <>
      <PageHeader title="Products" subtitle="Your food and supplement database" />
      <EmptyState icon="package" title="No products yet">
        Each product is saved once, so you never scan the same label twice.
      </EmptyState>
      <ComingSoon
        milestone={3}
        title="Product database and label scanning"
        items={[
          'Add, edit, duplicate and delete products; search and A–Z sorting',
          'Food, drink and supplement categories (e.g. whey, creatine)',
          'Scan a nutrition label: on-device text recognition, no internet or API key',
          'Review and correct every value before saving',
        ]}
      />
    </>
  );
}
