import { BadRequestException } from '@nestjs/common';

export const MEAL_TYPES = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export const MEAL_SOURCES = ['photo', 'manual'] as const;

export type MealType = (typeof MEAL_TYPES)[number];
export type MealSource = (typeof MEAL_SOURCES)[number];

export const MAX_ITEMS = 50;
export const MAX_GRAMS = 2000;
const MAX_NAME_LENGTH = 200;

/** Alimento de la comida, con los gramos ya confirmados por el usuario */
export interface CreateMealItem {
  /** Alimento de la USDA elegido en el análisis; null si no hubo coincidencia */
  fdcId: number | null;
  grams: number;
  /** Nombre en español que se muestra al usuario */
  name: string;
  usdaQuery: string | null;
  confidence: number | null;
}

export interface CreateMealInput {
  mealType: MealType | null;
  /** ISO 8601; null => ahora (lo pone la base de datos) */
  eatenAt: string | null;
  source: MealSource;
  items: CreateMealItem[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fail = (message: string): never => {
  throw new BadRequestException(message);
};

const optionalString = (value: unknown, field: string): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return fail(`${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_NAME_LENGTH) {
    return fail(`${field} must be at most ${MAX_NAME_LENGTH} characters`);
  }
  return trimmed === '' ? null : trimmed;
};

function parseItem(value: unknown, index: number): CreateMealItem {
  const at = `items[${index}]`;
  if (!isRecord(value)) return fail(`${at} must be an object`);

  const { fdcId, grams, confidence } = value;

  if (
    fdcId !== null &&
    fdcId !== undefined &&
    !(typeof fdcId === 'number' && Number.isInteger(fdcId) && fdcId > 0)
  ) {
    return fail(`${at}.fdcId must be a positive integer or null`);
  }

  if (
    typeof grams !== 'number' ||
    !Number.isFinite(grams) ||
    grams <= 0 ||
    grams > MAX_GRAMS
  ) {
    return fail(`${at}.grams must be a number between 0 and ${MAX_GRAMS}`);
  }

  const name = optionalString(value.name, `${at}.name`);
  if (name === null) return fail(`${at}.name is required`);

  if (
    confidence !== null &&
    confidence !== undefined &&
    !(typeof confidence === 'number' && confidence >= 0 && confidence <= 1)
  ) {
    return fail(`${at}.confidence must be a number between 0 and 1`);
  }

  return {
    fdcId: fdcId ?? null,
    grams: Math.round(grams * 10) / 10,
    name,
    usdaQuery: optionalString(value.usdaQuery, `${at}.usdaQuery`),
    confidence: confidence ?? null,
  };
}

/**
 * Valida el cuerpo de POST /meals y lo devuelve tipado.
 * Lanza BadRequestException (400) con el primer error que encuentra.
 */
export function parseCreateMeal(body: unknown): CreateMealInput {
  if (!isRecord(body)) return fail('Body must be a JSON object');

  const { mealType, eatenAt, source, items } = body;

  if (
    mealType !== null &&
    mealType !== undefined &&
    !MEAL_TYPES.includes(mealType as MealType)
  ) {
    return fail(`mealType must be one of: ${MEAL_TYPES.join(', ')}`);
  }

  if (source !== undefined && !MEAL_SOURCES.includes(source as MealSource)) {
    return fail(`source must be one of: ${MEAL_SOURCES.join(', ')}`);
  }

  let eatenAtIso: string | null = null;
  if (eatenAt !== null && eatenAt !== undefined) {
    const date = typeof eatenAt === 'string' ? new Date(eatenAt) : null;
    if (!date || Number.isNaN(date.getTime())) {
      return fail('eatenAt must be an ISO 8601 date');
    }
    eatenAtIso = date.toISOString();
  }

  if (!Array.isArray(items) || items.length === 0) {
    return fail('items must be a non-empty array');
  }
  if (items.length > MAX_ITEMS) {
    return fail(`items must have at most ${MAX_ITEMS} elements`);
  }

  return {
    mealType: (mealType as MealType | null | undefined) ?? null,
    eatenAt: eatenAtIso,
    source: (source as MealSource | undefined) ?? 'photo',
    items: items.map(parseItem),
  };
}
