import { useLiveQuery } from 'dexie-react-hooks';
import { db as appDb, requireKey, type TrackerDB } from './db';
import type { BodyPart, SplitTemplate } from './types';

/**
 * Split templates: named sets of body parts for a workout, e.g. "Push" = chest,
 * shoulders and triceps. Built-in ones are added by the seed data; the user can save
 * and delete their own.
 */

export const BUILT_IN_TEMPLATES: readonly Pick<SplitTemplate, 'name' | 'bodyParts' | 'program'>[] = [
  { program: 'Push/Pull/Legs', name: 'Push', bodyParts: ['chest', 'shoulders', 'triceps'] },
  { program: 'Push/Pull/Legs', name: 'Pull', bodyParts: ['back', 'biceps', 'forearms'] },
  { program: 'Push/Pull/Legs', name: 'Legs', bodyParts: ['legs', 'abs'] },
  { program: 'Bro split', name: 'Chest day', bodyParts: ['chest'] },
  { program: 'Bro split', name: 'Back day', bodyParts: ['back'] },
  { program: 'Bro split', name: 'Shoulder day', bodyParts: ['shoulders'] },
  { program: 'Bro split', name: 'Arm day', bodyParts: ['biceps', 'triceps', 'forearms'] },
  { program: 'Bro split', name: 'Leg day', bodyParts: ['legs'] },
  { program: 'Upper/Lower', name: 'Upper', bodyParts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
  { program: 'Upper/Lower', name: 'Lower', bodyParts: ['legs', 'abs'] },
  { program: 'Classic pairs', name: 'Chest + Triceps', bodyParts: ['chest', 'triceps'] },
  { program: 'Classic pairs', name: 'Back + Biceps + Shoulders', bodyParts: ['back', 'biceps', 'shoulders'] },
  { program: 'Classic pairs', name: 'Legs + Abs', bodyParts: ['legs', 'abs'] },
  { program: 'Full body', name: 'Full body', bodyParts: ['chest', 'back', 'shoulders', 'legs', 'abs'] },
];

export const CUSTOM_PROGRAM = 'Your templates';

export class TemplateNameTakenError extends Error {
  constructor(name: string) {
    super(`You already have a template called “${name}”.`);
    this.name = 'TemplateNameTakenError';
  }
}

export async function addSplitTemplate(
  name: string,
  bodyParts: readonly BodyPart[],
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean || bodyParts.length === 0) throw new Error('A template needs a name and at least one body part.');
  return database.transaction('rw', database.splitTemplates, async () => {
    const all = await database.splitTemplates.toArray();
    if (all.some((template) => !template.isBuiltIn && template.name.toLowerCase() === clean.toLowerCase())) {
      throw new TemplateNameTakenError(clean);
    }
    return requireKey(
      await database.splitTemplates.add({
        name: clean,
        bodyParts: [...new Set(bodyParts)],
        program: CUSTOM_PROGRAM,
        isBuiltIn: false,
        createdAt: now.getTime(),
      }),
    );
  });
}

/** Deletes one of the user's templates; built-in ones stay. */
export async function deleteSplitTemplate(id: number, database: TrackerDB = appDb): Promise<void> {
  await database.transaction('rw', database.splitTemplates, async () => {
    const template = await database.splitTemplates.get(id);
    if (template && !template.isBuiltIn) await database.splitTemplates.delete(id);
  });
}

/** All templates, built-in first in their programs, then the user's. */
export function useSplitTemplates(): SplitTemplate[] | undefined {
  return useLiveQuery(() => appDb.splitTemplates.toArray(), []);
}
