import { BadRequestException } from '@nestjs/common';

export const MAX_FOOD_NAME_LENGTH = 60;
export const MAX_GRAMS = 2000;
export const DEFAULT_GRAMS = 100;

export interface ResolveFoodInput {
  name: string;
  grams: number;
}

const fail = (message: string): never => {
  throw new BadRequestException(message);
};

/** Colapsa espacios y quita caracteres de control del nombre escrito. */
const cleanName = (value: string): string =>
  value
    .replace(/[\p{Cc}"`]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Valida el cuerpo de POST /foods/resolve. Lanza BadRequestException (400)
 * al primer error.
 */
export function parseResolveFood(body: unknown): ResolveFoodInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail('Body must be a JSON object');
  }
  const source = body as Record<string, unknown>;

  if (typeof source.name !== 'string') return fail('name must be a string');
  const name = cleanName(source.name);
  if (name === '') return fail('name is required');
  if (name.length > MAX_FOOD_NAME_LENGTH) {
    return fail(`name must be at most ${MAX_FOOD_NAME_LENGTH} characters`);
  }

  const grams = source.grams ?? DEFAULT_GRAMS;
  if (
    typeof grams !== 'number' ||
    !Number.isFinite(grams) ||
    grams <= 0 ||
    grams > MAX_GRAMS
  ) {
    return fail(
      `grams must be a number greater than 0 and at most ${MAX_GRAMS}`,
    );
  }

  return { name, grams };
}
