import { BadRequestException } from '@nestjs/common';
import { parseCreateMeal } from './create-meal.dto';

const item = { fdcId: 171505, grams: 150, name: 'Pollo' };

describe('parseCreateMeal', () => {
  it('acepta el cuerpo mínimo y aplica los valores por defecto', () => {
    expect(parseCreateMeal({ items: [item] })).toEqual({
      mealType: null,
      eatenAt: null,
      source: 'photo',
      items: [
        {
          fdcId: 171505,
          grams: 150,
          name: 'Pollo',
          usdaQuery: null,
          confidence: null,
        },
      ],
    });
  });

  it('normaliza fecha, textos y gramos', () => {
    const result = parseCreateMeal({
      mealType: 'lunch',
      source: 'manual',
      eatenAt: '2026-11-21T14:11:00+01:00',
      items: [
        {
          fdcId: null,
          grams: 120.26,
          name: '  Arroz  ',
          usdaQuery: ' white rice cooked ',
          confidence: 0.8,
        },
      ],
    });

    expect(result).toMatchObject({
      mealType: 'lunch',
      source: 'manual',
      eatenAt: '2026-11-21T13:11:00.000Z',
    });
    expect(result.items[0]).toEqual({
      fdcId: null,
      grams: 120.3,
      name: 'Arroz',
      usdaQuery: 'white rice cooked',
      confidence: 0.8,
    });
  });

  it.each([
    ['cuerpo que no es objeto', 'texto', /JSON object/],
    ['items ausente', {}, /items must be a non-empty array/],
    ['items vacío', { items: [] }, /items must be a non-empty array/],
    [
      'demasiados items',
      { items: Array.from({ length: 51 }, () => item) },
      /at most 50/,
    ],
    ['item que no es objeto', { items: ['x'] }, /items\[0\] must be an object/],
    ['fdcId decimal', { items: [{ ...item, fdcId: 1.5 }] }, /fdcId/],
    ['fdcId negativo', { items: [{ ...item, fdcId: -1 }] }, /fdcId/],
    ['fdcId en texto', { items: [{ ...item, fdcId: '171505' }] }, /fdcId/],
    ['gramos a cero', { items: [{ ...item, grams: 0 }] }, /grams/],
    ['gramos excesivos', { items: [{ ...item, grams: 2001 }] }, /grams/],
    ['gramos en texto', { items: [{ ...item, grams: '150' }] }, /grams/],
    ['nombre vacío', { items: [{ ...item, name: '   ' }] }, /name is required/],
    [
      'nombre ausente',
      { items: [{ fdcId: 1, grams: 10 }] },
      /name is required/,
    ],
    [
      'confianza fuera de rango',
      { items: [{ ...item, confidence: 2 }] },
      /confidence/,
    ],
    ['mealType inválido', { mealType: 'brunch', items: [item] }, /mealType/],
    ['source inválido', { source: 'voice', items: [item] }, /source/],
    ['fecha inválida', { eatenAt: 'ayer', items: [item] }, /eatenAt/],
    [
      'error en el segundo item',
      { items: [item, { ...item, grams: -5 }] },
      /items\[1\]\.grams/,
    ],
  ])('rechaza (400) %s', (_caso, body, message) => {
    expect(() => parseCreateMeal(body)).toThrow(BadRequestException);
    expect(() => parseCreateMeal(body)).toThrow(message);
  });
});
