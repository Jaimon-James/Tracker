import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { nutrientsForPortion, scaleNutrients, type Portion } from '../lib/portion';
import { db as appDb, requireKey, type TrackerDB } from './db';
import { ProductNotFoundError } from './products';
import type { FoodLogEntry, ISODate, MealType, Nutrients, Product, QuantityUnit } from './types';

/**
 * The food diary. Each entry keeps its own copy of the product's name and of the
 * nutrients in the amount eaten, so editing or deleting a product never changes what
 * was logged.
 */

export interface FoodLogInput {
  date: ISODate;
  meal: MealType;
  quantity: number;
  unit: QuantityUnit;
}

/** The product can't be measured in that unit, e.g. servings without a serving size. */
export class UnitNotAvailableError extends Error {
  constructor(unit: QuantityUnit) {
    super(`This product can't be logged in ${unit === 'serving' ? 'servings' : unit}.`);
    this.name = 'UnitNotAvailableError';
  }
}

export class FoodEntryNotFoundError extends Error {
  constructor(id: number) {
    super(`Food entry ${id} no longer exists.`);
    this.name = 'FoodEntryNotFoundError';
  }
}

const NUTRIENT_KEYS = ['kcal', 'proteinG', 'carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg'] as const;

/** The entry without its nutrient values, so new ones can replace them. */
function withoutNutrients(entry: FoodLogEntry): Omit<FoodLogEntry, keyof Nutrients> {
  const rest: Partial<FoodLogEntry> = { ...entry };
  for (const key of NUTRIENT_KEYS) delete rest[key];
  return rest as Omit<FoodLogEntry, keyof Nutrients>;
}

/** Logs a portion of a product, and counts the product as used (recent and frequent lists). */
export async function logFood(
  productId: number,
  input: FoodLogInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction('rw', database.foodLog, database.products, async () => {
    const product = await database.products.get(productId);
    if (!product) throw new ProductNotFoundError(productId);
    const nutrients = nutrientsForPortion(product, input.quantity, input.unit);
    if (!nutrients) throw new UnitNotAvailableError(input.unit);

    const entry: FoodLogEntry = {
      date: input.date,
      meal: input.meal,
      productId,
      productName: product.name,
      ...(product.brand ? { brand: product.brand } : {}),
      ...(product.servingLabel ? { servingLabel: product.servingLabel } : {}),
      quantity: input.quantity,
      unit: input.unit,
      ...nutrients,
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
    };
    const id = requireKey(await database.foodLog.add(entry));
    await database.products.update(productId, {
      useCount: product.useCount + 1,
      lastUsedAt: now.getTime(),
    });
    return id;
  });
}

/**
 * Changes an entry's amount, unit, meal or date. A new amount in the same unit scales
 * the saved values; a new unit works them out again from the product, which must still
 * exist.
 */
export async function updateFoodEntry(
  id: number,
  input: FoodLogInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.foodLog, database.products, async () => {
    const entry = await database.foodLog.get(id);
    if (!entry) throw new FoodEntryNotFoundError(id);

    let nutrients: Nutrients | undefined;
    if (input.unit === entry.unit) {
      nutrients = scaleNutrients(entry, input.quantity / entry.quantity);
    } else {
      const product = entry.productId === undefined ? undefined : await database.products.get(entry.productId);
      nutrients = product && nutrientsForPortion(product, input.quantity, input.unit);
    }
    if (!nutrients) throw new UnitNotAvailableError(input.unit);

    await database.foodLog.put({
      ...withoutNutrients(entry),
      ...nutrients,
      date: input.date,
      meal: input.meal,
      quantity: input.quantity,
      unit: input.unit,
      updatedAt: now.getTime(),
    });
  });
}

export async function deleteFoodEntry(id: number, database: TrackerDB = appDb): Promise<void> {
  await database.foodLog.delete(id);
}

/** The portion of a product logged most recently, to suggest it again. */
export async function lastPortion(
  productId: number,
  database: TrackerDB = appDb,
): Promise<Portion | undefined> {
  const entries = await database.foodLog.where('productId').equals(productId).sortBy('createdAt');
  const last = entries.at(-1);
  return last && { quantity: last.quantity, unit: last.unit };
}

/** Products logged most recently, newest first. */
export function getRecentProducts(limit: number, database: TrackerDB = appDb): Promise<Product[]> {
  return database.products.orderBy('lastUsedAt').reverse().limit(limit).toArray();
}

/** Products logged most often, then most recently. */
export async function getFrequentProducts(limit: number, database: TrackerDB = appDb): Promise<Product[]> {
  const used = await database.products.where('useCount').above(0).toArray();
  return used
    .sort((a, b) => b.useCount - a.useCount || (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
    .slice(0, limit);
}

/* ------------------------------------------------------------- Hooks */

/** A day's entries, updated live. `undefined` while loading. */
export function useDayLog(date: ISODate): FoodLogEntry[] | undefined {
  return useLiveQuery(() => appDb.foodLog.where('date').equals(date).sortBy('createdAt'), [date]);
}

export function useFoodEntry(id: number): { entry: FoodLogEntry | undefined; loaded: boolean } {
  const result = useLiveQuery(async () => ({ row: await appDb.foodLog.get(id) }), [id]);
  return useMemo(() => ({ entry: result?.row, loaded: result !== undefined }), [result]);
}

/** Recent and frequent products for quick logging; a product appears in one list only. */
export function useQuickProducts(limit: number): { recent: Product[]; frequent: Product[] } | undefined {
  return useLiveQuery(async () => {
    const recent = await getRecentProducts(limit);
    const recentIds = new Set(recent.map((product) => product.id));
    const frequent = (await getFrequentProducts(limit * 2))
      .filter((product) => !recentIds.has(product.id))
      .slice(0, limit);
    return { recent, frequent };
  }, [limit]);
}
