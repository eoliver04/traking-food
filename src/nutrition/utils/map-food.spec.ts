import { UsdaSearchFood } from 'src/nutrition/dto/nutrition-values.dto';
import { getEnergyKcal, mapFood } from './map-food';

describe('getEnergyKcal', () => {
  it('elige el Energy en KCAL aunque el de kJ venga primero', () => {
    expect(
      getEnergyKcal([
        { nutrientName: 'Energy', unitName: 'kJ', value: 643 },
        { nutrientName: 'Energy', unitName: 'KCAL', value: 154 },
      ]),
    ).toBe(154);
  });

  it('elige el Energy en KCAL cuando viene primero', () => {
    expect(
      getEnergyKcal([
        { nutrientName: 'Energy', unitName: 'KCAL', value: 167 },
        { nutrientName: 'Energy', unitName: 'kJ', value: 697 },
      ]),
    ).toBe(167);
  });

  it('convierte de kJ si solo viene en kJ', () => {
    // 1320 kJ / 4.184 = 315.5 kcal
    expect(
      getEnergyKcal([{ nutrientName: 'Energy', unitName: 'kJ', value: 1320 }]),
    ).toBe(315.5);
  });

  it('asume kcal si Energy no trae unidad', () => {
    expect(getEnergyKcal([{ nutrientName: 'Energy', value: 150 }])).toBe(150);
  });

  it('usa la energía de Atwater de los alimentos Foundation', () => {
    expect(
      getEnergyKcal([
        {
          nutrientName: 'Energy (Atwater General Factors)',
          value: 626,
          unitName: 'KCAL',
        },
        {
          nutrientName: 'Energy (Atwater Specific Factors)',
          value: 579,
          unitName: 'KCAL',
        },
      ]),
    ).toBe(579);
    expect(
      getEnergyKcal([
        {
          nutrientName: 'Energy (Atwater General Factors)',
          value: 626,
          unitName: 'KCAL',
        },
      ]),
    ).toBe(626);
  });

  it('devuelve null si no hay Energy', () => {
    expect(
      getEnergyKcal([{ nutrientName: 'Protein', unitName: 'G', value: 5 }]),
    ).toBeNull();
  });
});

describe('mapFood', () => {
  const omelet: UsdaSearchFood = {
    fdcId: 172185,
    description: 'Egg, whole, cooked, omelet',
    foodNutrients: [
      { nutrientName: 'Energy', unitName: 'kJ', value: 643 },
      { nutrientName: 'Energy', unitName: 'KCAL', value: 154 },
      { nutrientName: 'Protein', unitName: 'G', value: 10.6 },
      {
        nutrientName: 'Carbohydrate, by difference',
        unitName: 'G',
        value: 0.6,
      },
      { nutrientName: 'Total lipid (fat)', unitName: 'G', value: 12 },
    ],
  };

  it('mapea los macros y las calorías en kcal', () => {
    expect(mapFood(omelet)).toEqual({
      fdcId: 172185,
      name: 'Egg, whole, cooked, omelet',
      calories: 154,
      protein: 10.6,
      carbohydrates: 0.6,
      fat: 12,
    });
  });

  it('deja null los nutrientes que faltan', () => {
    expect(
      mapFood({ fdcId: 1, description: 'Vacío', foodNutrients: [] }),
    ).toEqual({
      fdcId: 1,
      name: 'Vacío',
      calories: null,
      protein: null,
      carbohydrates: null,
      fat: null,
    });
  });

  it('no rompe si foodNutrients no viene', () => {
    expect(mapFood({ fdcId: 1, description: 'Sin datos' }).calories).toBeNull();
  });
});
