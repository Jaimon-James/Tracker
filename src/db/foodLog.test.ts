import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import type { TrackerDB } from './db';
import {
  deleteFoodEntry,
  FoodEntryNotFoundError,
  getFrequentProducts,
  getRecentProducts,
  lastPortion,
  logFood,
  UnitNotAvailableError,
  updateFoodEntry,
} from './foodLog';
import { getGoalForDate } from './goals';
import { addProduct, deleteProduct, ProductNotFoundError, updateProduct, type ProductInput } from './products';
import type { GoalPlan } from './types';

const freshDb = setupTestDatabases();

const at = (day: number, hour = 9) => new Date(2026, 11, day, hour, 0);

const OATS: ProductInput = {
  name: 'Rolled oats',
  brand: 'Quaker',
  category: 'food',
  basisAmount: 100,
  basisUnit: 'g',
  servingSize: 40,
  servingUnit: 'g',
  servingLabel: '1 cup',
  kcal: 389,
  proteinG: 13.2,
  carbsG: 66.3,
  fatG: 6.9,
  source: 'manual',
};

const MILK: ProductInput = { name: 'Milk', category: 'drink', basisAmount: 100, basisUnit: 'ml', kcal: 64, proteinG: 3.3, source: 'manual' };

async function setup(database: TrackerDB) {
  const oats = await addProduct(OATS, database, at(1));
  const milk = await addProduct(MILK, database, at(1));
  return { oats, milk };
}

describe('logFood', () => {
  it('saves a snapshot of the portion and counts the product as used', async () => {
    const database = freshDb();
    const { oats } = await setup(database);

    const id = await logFood(oats, { date: '2026-12-18', meal: 'breakfast', quantity: 1, unit: 'serving' }, database, at(18));

    expect(await database.foodLog.get(id)).toEqual({
      id,
      date: '2026-12-18',
      meal: 'breakfast',
      productId: oats,
      productName: 'Rolled oats',
      brand: 'Quaker',
      servingLabel: '1 cup',
      quantity: 1,
      unit: 'serving',
      kcal: 155.6,
      proteinG: 5.28,
      carbsG: 26.52,
      fatG: 2.76,
      createdAt: at(18).getTime(),
      updatedAt: at(18).getTime(),
    });
    expect(await database.products.get(oats)).toMatchObject({ useCount: 1, lastUsedAt: at(18).getTime() });
  });

  it('refuses a unit the product has no size for', async () => {
    const database = freshDb();
    const { milk } = await setup(database);
    await expect(
      logFood(milk, { date: '2026-12-18', meal: 'snack', quantity: 1, unit: 'serving' }, database),
    ).rejects.toBeInstanceOf(UnitNotAvailableError);
    expect(await database.foodLog.count()).toBe(0);
    expect((await database.products.get(milk))?.useCount).toBe(0);
  });

  it('refuses a product that no longer exists', async () => {
    const database = freshDb();
    await expect(
      logFood(99, { date: '2026-12-18', meal: 'snack', quantity: 1, unit: 'g' }, database),
    ).rejects.toBeInstanceOf(ProductNotFoundError);
  });

  it('keeps history when the product is edited or deleted', async () => {
    const database = freshDb();
    const { oats } = await setup(database);
    const id = await logFood(oats, { date: '2026-12-18', meal: 'breakfast', quantity: 100, unit: 'g' }, database);
    await updateProduct(oats, { ...OATS, kcal: 999, name: 'Renamed' }, database);
    await deleteProduct(oats, database);
    expect(await database.foodLog.get(id)).toMatchObject({ productName: 'Rolled oats', kcal: 389 });
  });
});

describe('updateFoodEntry', () => {
  it('scales the saved values for a new amount, and moves meal and date', async () => {
    const database = freshDb();
    const { oats } = await setup(database);
    const id = await logFood(oats, { date: '2026-12-18', meal: 'breakfast', quantity: 40, unit: 'g' }, database, at(18));
    // A later edit of the product doesn't change the entry's values.
    await updateProduct(oats, { ...OATS, kcal: 999 }, database);

    await updateFoodEntry(id, { date: '2026-12-17', meal: 'snack', quantity: 60, unit: 'g' }, database, at(18, 12));

    expect(await database.foodLog.get(id)).toMatchObject({
      date: '2026-12-17',
      meal: 'snack',
      quantity: 60,
      kcal: 233.4,
      proteinG: 7.92,
      createdAt: at(18).getTime(),
      updatedAt: at(18, 12).getTime(),
    });
  });

  it('works values out from the product for a new unit', async () => {
    const database = freshDb();
    const { oats } = await setup(database);
    const id = await logFood(oats, { date: '2026-12-18', meal: 'breakfast', quantity: 40, unit: 'g' }, database);
    await updateFoodEntry(id, { date: '2026-12-18', meal: 'breakfast', quantity: 2, unit: 'serving' }, database);
    expect(await database.foodLog.get(id)).toMatchObject({ quantity: 2, unit: 'serving', kcal: 311.2 });
  });

  it('cannot change the unit once the product is deleted', async () => {
    const database = freshDb();
    const { oats } = await setup(database);
    const id = await logFood(oats, { date: '2026-12-18', meal: 'breakfast', quantity: 40, unit: 'g' }, database);
    await deleteProduct(oats, database);
    await expect(
      updateFoodEntry(id, { date: '2026-12-18', meal: 'breakfast', quantity: 1, unit: 'serving' }, database),
    ).rejects.toBeInstanceOf(UnitNotAvailableError);
  });

  it('reports a missing entry', async () => {
    const database = freshDb();
    await expect(
      updateFoodEntry(5, { date: '2026-12-18', meal: 'lunch', quantity: 1, unit: 'g' }, database),
    ).rejects.toBeInstanceOf(FoodEntryNotFoundError);
  });
});

describe('quick lists', () => {
  it('lists recent and frequent products and the last portion', async () => {
    const database = freshDb();
    const { oats, milk } = await setup(database);
    await addProduct({ ...MILK, name: 'Never used' }, database);
    await logFood(oats, { date: '2026-12-16', meal: 'breakfast', quantity: 40, unit: 'g' }, database, at(16));
    await logFood(oats, { date: '2026-12-17', meal: 'breakfast', quantity: 60, unit: 'g' }, database, at(17));
    await logFood(milk, { date: '2026-12-18', meal: 'breakfast', quantity: 200, unit: 'ml' }, database, at(18));

    expect((await getRecentProducts(5, database)).map((product) => product.name)).toEqual(['Milk', 'Rolled oats']);
    expect((await getFrequentProducts(5, database)).map((product) => product.name)).toEqual(['Rolled oats', 'Milk']);
    expect(await lastPortion(oats, database)).toEqual({ quantity: 60, unit: 'g' });
    expect(await lastPortion(999, database)).toBeUndefined();
  });

  it('deletes an entry', async () => {
    const database = freshDb();
    const { oats } = await setup(database);
    const id = await logFood(oats, { date: '2026-12-18', meal: 'lunch', quantity: 40, unit: 'g' }, database);
    await deleteFoodEntry(id, database);
    expect(await database.foodLog.count()).toBe(0);
  });
});

describe('getGoalForDate', () => {
  const plan = (startDate: string, calorieGoal: number): GoalPlan => ({
    planId: 'moderate_cut',
    startDate,
    bmrFormula: 'mifflin_st_jeor',
    bmrKcal: 1700,
    tdeeKcal: 2400,
    weightKg: 80,
    proteinPerKg: 2,
    calorieGoal,
    proteinGoalG: 160,
    createdAt: 0,
  });

  it('uses the latest plan that started on or before the day', async () => {
    const database = freshDb();
    expect(await getGoalForDate('2026-12-18', database)).toBeUndefined();
    await database.goalPlans.bulkAdd([plan('2026-12-01', 1900), plan('2026-12-15', 2000)]);
    expect((await getGoalForDate('2026-11-30', database))?.calorieGoal).toBeUndefined();
    expect((await getGoalForDate('2026-12-10', database))?.calorieGoal).toBe(1900);
    expect((await getGoalForDate('2026-12-15', database))?.calorieGoal).toBe(2000);
    expect((await getGoalForDate('2026-12-31', database))?.calorieGoal).toBe(2000);
  });
});
