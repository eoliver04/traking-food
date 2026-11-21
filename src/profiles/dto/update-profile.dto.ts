import { BadRequestException } from '@nestjs/common';

export const MAX_NAME_LENGTH = 40;
export const MAX_CALORIE_GOAL = 20000;
export const MAX_MACRO_GOAL = 2000;

/** Campos del perfil que el usuario puede cambiar; todos opcionales. */
export interface UpdateProfileInput {
  name?: string;
  dailyCalorieGoal?: number;
  proteinGoal?: number;
  carbsGoal?: number;
  fatGoal?: number;
  timezone?: string;
}

const GOALS = [
  ['dailyCalorieGoal', MAX_CALORIE_GOAL],
  ['proteinGoal', MAX_MACRO_GOAL],
  ['carbsGoal', MAX_MACRO_GOAL],
  ['fatGoal', MAX_MACRO_GOAL],
] as const;

const fail = (message: string): never => {
  throw new BadRequestException(message);
};

const isValidTimezone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * Valida el cuerpo de PATCH /profiles/me. Solo acepta los campos conocidos
 * y exige al menos uno. Lanza BadRequestException (400) al primer error.
 */
export function parseUpdateProfile(body: unknown): UpdateProfileInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail('Body must be a JSON object');
  }
  const source = body as Record<string, unknown>;
  const result: UpdateProfileInput = {};

  if (source.name !== undefined) {
    if (typeof source.name !== 'string') return fail('name must be a string');
    const name = source.name.trim();
    if (name.length > MAX_NAME_LENGTH) {
      return fail(`name must be at most ${MAX_NAME_LENGTH} characters`);
    }
    result.name = name;
  }

  for (const [field, max] of GOALS) {
    const value = source[field];
    if (value === undefined) continue;
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > max
    ) {
      return fail(`${field} must be an integer between 1 and ${max}`);
    }
    result[field] = value;
  }

  if (source.timezone !== undefined) {
    if (
      typeof source.timezone !== 'string' ||
      !isValidTimezone(source.timezone)
    ) {
      return fail('timezone must be a valid IANA time zone');
    }
    result.timezone = source.timezone;
  }

  if (Object.keys(result).length === 0) {
    return fail('At least one profile field is required');
  }
  return result;
}
