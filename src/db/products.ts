import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db as appDb, requireKey, type TrackerDB } from './db';
import type { BasisUnit, Product, ProductCategory } from './types';

/**
 * The product database: each product is saved once (scanned or typed in) and reused
 * whenever food is logged. Name + brand is unique, so the same product can't be
 * saved twice.
 */

/** The fields of a product that the user fills in. */
export interface ProductInput {
  name: string;
  brand?: string;
  category: ProductCategory;
  basisAmount: number;
  basisUnit: BasisUnit;
  servingSize?: number;
  servingUnit?: 'g' | 'ml';
  servingLabel?: string;
  kcal: number;
  proteinG: number;
  carbsG?: number;
  sugarsG?: number;
  fatG?: number;
  fibreG?: number;
  sodiumMg?: number;
  source: 'manual' | 'scan';
  notes?: string;
}

/** For comparing names: case, accents and extra spaces don't count. */
function comparable(text: string | undefined): string {
  return (text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Whey Protein" by "Acme" → "whey protein|acme". Stored with a unique index. */
export function productNameKey(name: string, brand?: string): string {
  return `${comparable(name)}|${comparable(brand)}`;
}

export class DuplicateProductError extends Error {
  readonly existingId: number;

  constructor(existing: Product) {
    super(
      existing.brand
        ? `"${existing.name}" by ${existing.brand} is already saved.`
        : `"${existing.name}" is already saved.`,
    );
    this.name = 'DuplicateProductError';
    this.existingId = existing.id ?? -1;
  }
}

export class ProductNotFoundError extends Error {
  constructor(id: number) {
    super(`Product ${id} no longer exists.`);
    this.name = 'ProductNotFoundError';
  }
}

export function getProduct(id: number, database: TrackerDB = appDb): Promise<Product | undefined> {
  return database.products.get(id);
}

/** Another product with the same name and brand, if there is one. */
export async function findDuplicateProduct(
  name: string,
  brand: string | undefined,
  excludeId?: number,
  database: TrackerDB = appDb,
): Promise<Product | undefined> {
  const existing = await database.products.where('nameKey').equals(productNameKey(name, brand)).first();
  return existing && existing.id !== excludeId ? existing : undefined;
}

/** The stored fields from the input: trimmed text, and no keys for empty optional fields. */
function productFields(input: ProductInput) {
  const name = input.name.trim().replace(/\s+/g, ' ');
  const brand = input.brand?.trim().replace(/\s+/g, ' ');
  const servingLabel = input.servingLabel?.trim();
  const notes = input.notes?.trim();
  const optional = {
    carbsG: input.carbsG,
    sugarsG: input.sugarsG,
    fatG: input.fatG,
    fibreG: input.fibreG,
    sodiumMg: input.sodiumMg,
  };
  return {
    name,
    ...(brand ? { brand } : {}),
    nameKey: productNameKey(name, brand),
    category: input.category,
    basisAmount: input.basisAmount,
    basisUnit: input.basisUnit,
    ...(input.servingSize !== undefined
      ? { servingSize: input.servingSize, servingUnit: input.servingUnit ?? 'g' }
      : {}),
    // Kept without a size too: "per 1 bar" is useful when values are per serving.
    ...(servingLabel ? { servingLabel } : {}),
    kcal: input.kcal,
    proteinG: input.proteinG,
    ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== undefined)),
    source: input.source,
    ...(notes ? { notes } : {}),
  };
}

/** Saves a new product. Throws DuplicateProductError when the name and brand are taken. */
export async function addProduct(
  input: ProductInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction('rw', database.products, async () => {
    const duplicate = await findDuplicateProduct(input.name, input.brand, undefined, database);
    if (duplicate) throw new DuplicateProductError(duplicate);
    const product: Product = {
      ...productFields(input),
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
      useCount: 0,
    };
    return requireKey(await database.products.add(product));
  });
}

/** Saves changes to a product, keeping its history (created, last used, use count). */
export async function updateProduct(
  id: number,
  input: ProductInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.products, async () => {
    const current = await database.products.get(id);
    if (!current) throw new ProductNotFoundError(id);
    const duplicate = await findDuplicateProduct(input.name, input.brand, id, database);
    if (duplicate) throw new DuplicateProductError(duplicate);
    await database.products.put({
      ...productFields(input),
      // A scanned product stays "scan" when its values are corrected by hand.
      source: current.source === 'scan' ? 'scan' : input.source,
      id,
      createdAt: current.createdAt,
      updatedAt: now.getTime(),
      ...(current.lastUsedAt !== undefined ? { lastUsedAt: current.lastUsedAt } : {}),
      useCount: current.useCount,
    });
  });
}

/** Deletes a product. Food already logged keeps its own copy of the values. */
export async function deleteProduct(id: number, database: TrackerDB = appDb): Promise<void> {
  await database.products.delete(id);
}

/** A free name for a copy: "Oats (copy)", then "Oats (copy 2)" and so on. */
export async function copyName(
  name: string,
  brand: string | undefined,
  database: TrackerDB = appDb,
): Promise<string> {
  const base = name.replace(/\s*\(copy(?: \d+)?\)$/i, '');
  for (let n = 1; ; n += 1) {
    const candidate = n === 1 ? `${base} (copy)` : `${base} (copy ${n})`;
    if (!(await findDuplicateProduct(candidate, brand, undefined, database))) return candidate;
  }
}

/* ------------------------------------------------------------ Listing */

export type ProductSort = 'az' | 'za' | 'newest';

export interface ProductFilter {
  query?: string;
  category?: ProductCategory | 'all';
  sort?: ProductSort;
}

/**
 * Filters and sorts products. Every word of the query must appear in the name or the
 * brand; case and accents are ignored.
 */
export function filterProducts(products: readonly Product[], filter: ProductFilter = {}): Product[] {
  const words = comparable(filter.query).split(' ').filter(Boolean);
  const category = filter.category ?? 'all';
  const matches = products.filter((product) => {
    if (category !== 'all' && product.category !== category) return false;
    const haystack = `${comparable(product.name)} ${comparable(product.brand)}`;
    return words.every((word) => haystack.includes(word));
  });

  const byName = (a: Product, b: Product) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }) ||
    (a.brand ?? '').localeCompare(b.brand ?? '', undefined, { sensitivity: 'base' });
  const sort = filter.sort ?? 'az';
  return matches.sort((a, b) =>
    sort === 'newest' ? b.createdAt - a.createdAt : sort === 'za' ? byName(b, a) : byName(a, b),
  );
}

/** Every product, updated live. `undefined` while loading. */
export function useProducts(): Product[] | undefined {
  return useLiveQuery(() => appDb.products.toArray(), []);
}

/** One product, updated live. `loaded` is false until the database has answered. */
export function useProduct(id: number): { product: Product | undefined; loaded: boolean } {
  const result = useLiveQuery(async () => ({ row: await appDb.products.get(id) }), [id]);
  return useMemo(() => ({ product: result?.row, loaded: result !== undefined }), [result]);
}
