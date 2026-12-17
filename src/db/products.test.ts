import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import {
  addProduct,
  copyName,
  deleteProduct,
  DuplicateProductError,
  filterProducts,
  productNameKey,
  ProductNotFoundError,
  updateProduct,
  type ProductInput,
} from './products';
import type { Product } from './types';

const freshDb = setupTestDatabases();

const NOW = new Date(2026, 11, 18, 9, 0);
const LATER = new Date(2026, 11, 19, 9, 0);

const WHEY: ProductInput = {
  name: '  Whey   Protein ',
  brand: ' Acme ',
  category: 'supplement',
  basisAmount: 100,
  basisUnit: 'g',
  servingSize: 33,
  servingUnit: 'g',
  servingLabel: ' 1 scoop ',
  kcal: 400,
  proteinG: 75.8,
  carbsG: 9.1,
  fatG: 6.1,
  source: 'scan',
};

describe('productNameKey', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(productNameKey('  Crème   Brûlée ', 'ACME')).toBe('creme brulee|acme');
    expect(productNameKey('Oats')).toBe('oats|');
  });
});

describe('addProduct', () => {
  it('saves a tidy product', async () => {
    const database = freshDb();
    const id = await addProduct(WHEY, database, NOW);
    expect(await database.products.get(id)).toEqual({
      id,
      name: 'Whey Protein',
      brand: 'Acme',
      nameKey: 'whey protein|acme',
      category: 'supplement',
      basisAmount: 100,
      basisUnit: 'g',
      servingSize: 33,
      servingUnit: 'g',
      servingLabel: '1 scoop',
      kcal: 400,
      proteinG: 75.8,
      carbsG: 9.1,
      fatG: 6.1,
      source: 'scan',
      createdAt: NOW.getTime(),
      updatedAt: NOW.getTime(),
      useCount: 0,
    });
  });

  it('refuses the same name and brand, whatever the case', async () => {
    const database = freshDb();
    const id = await addProduct(WHEY, database, NOW);
    const attempt = addProduct({ ...WHEY, name: 'WHEY protein', brand: 'acme' }, database, NOW);
    await expect(attempt).rejects.toBeInstanceOf(DuplicateProductError);
    await expect(attempt).rejects.toMatchObject({ existingId: id });
  });

  it('allows the same name with another brand or none', async () => {
    const database = freshDb();
    await addProduct(WHEY, database, NOW);
    await addProduct({ ...WHEY, brand: 'Other' }, database, NOW);
    await addProduct({ ...WHEY, brand: undefined }, database, NOW);
    expect(await database.products.count()).toBe(3);
  });

  it('stores no serving unit without a serving size, but keeps the description', async () => {
    const database = freshDb();
    const id = await addProduct(
      { ...WHEY, servingSize: undefined, servingLabel: '1 scoop' },
      database,
      NOW,
    );
    const product = await database.products.get(id);
    expect(product).not.toHaveProperty('servingSize');
    expect(product).not.toHaveProperty('servingUnit');
    expect(product?.servingLabel).toBe('1 scoop');
  });
});

describe('updateProduct', () => {
  it('changes values and keeps the history', async () => {
    const database = freshDb();
    const id = await addProduct(WHEY, database, NOW);
    await database.products.update(id, { useCount: 4, lastUsedAt: 123 });

    await updateProduct(id, { ...WHEY, kcal: 390, carbsG: undefined, source: 'manual' }, database, LATER);

    const product = await database.products.get(id);
    expect(product).toMatchObject({
      kcal: 390,
      source: 'scan',
      createdAt: NOW.getTime(),
      updatedAt: LATER.getTime(),
      useCount: 4,
      lastUsedAt: 123,
    });
    expect(product).not.toHaveProperty('carbsG');
  });

  it('refuses a rename onto another product', async () => {
    const database = freshDb();
    await addProduct(WHEY, database, NOW);
    const oats = await addProduct({ ...WHEY, name: 'Oats', category: 'food' }, database, NOW);
    await expect(updateProduct(oats, WHEY, database, LATER)).rejects.toBeInstanceOf(
      DuplicateProductError,
    );
  });

  it('allows saving a product under its own name', async () => {
    const database = freshDb();
    const id = await addProduct(WHEY, database, NOW);
    await expect(updateProduct(id, { ...WHEY, kcal: 401 }, database, LATER)).resolves.toBeUndefined();
  });

  it('reports a product that no longer exists', async () => {
    const database = freshDb();
    await expect(updateProduct(99, WHEY, database, NOW)).rejects.toBeInstanceOf(ProductNotFoundError);
  });
});

describe('deleteProduct and copyName', () => {
  it('deletes a product', async () => {
    const database = freshDb();
    const id = await addProduct(WHEY, database, NOW);
    await deleteProduct(id, database);
    expect(await database.products.count()).toBe(0);
  });

  it('finds a free name for a copy', async () => {
    const database = freshDb();
    await addProduct(WHEY, database, NOW);
    expect(await copyName('Whey Protein', 'Acme', database)).toBe('Whey Protein (copy)');
    await addProduct({ ...WHEY, name: 'Whey Protein (copy)' }, database, NOW);
    expect(await copyName('Whey Protein', 'Acme', database)).toBe('Whey Protein (copy 2)');
    expect(await copyName('Whey Protein (copy)', 'Acme', database)).toBe('Whey Protein (copy 2)');
  });
});

describe('filterProducts', () => {
  const make = (name: string, brand: string | undefined, category: Product['category'], createdAt: number): Product => ({
    name,
    ...(brand ? { brand } : {}),
    nameKey: productNameKey(name, brand),
    category,
    basisAmount: 100,
    basisUnit: 'g',
    kcal: 100,
    proteinG: 1,
    source: 'manual',
    createdAt,
    updatedAt: createdAt,
    useCount: 0,
  });
  const products = [
    make('rolled oats', 'Quaker', 'food', 2),
    make('Whey Protein', 'Acme', 'supplement', 3),
    make('Banana', undefined, 'food', 1),
    make('Oat milk', 'Oatly', 'drink', 4),
  ];
  const names = (list: Product[]) => list.map((product) => product.name);

  it('sorts A–Z by default, ignoring case', () => {
    expect(names(filterProducts(products))).toEqual(['Banana', 'Oat milk', 'rolled oats', 'Whey Protein']);
  });

  it('sorts Z–A and newest first', () => {
    expect(names(filterProducts(products, { sort: 'za' }))).toEqual([
      'Whey Protein',
      'rolled oats',
      'Oat milk',
      'Banana',
    ]);
    expect(names(filterProducts(products, { sort: 'newest' }))[0]).toBe('Oat milk');
  });

  it('matches every word in name or brand', () => {
    expect(names(filterProducts(products, { query: 'oat' }))).toEqual(['Oat milk', 'rolled oats']);
    expect(names(filterProducts(products, { query: 'OATS quaker' }))).toEqual(['rolled oats']);
    expect(names(filterProducts(products, { query: 'acme' }))).toEqual(['Whey Protein']);
  });

  it('filters by category', () => {
    expect(names(filterProducts(products, { category: 'food' }))).toEqual(['Banana', 'rolled oats']);
  });
});
