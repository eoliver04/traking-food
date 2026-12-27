import {
  FoodSearchResult,
  UsdaNutrient,
  UsdaSearchFood,
} from 'src/nutrition/dto/nutrition-values.dto';

/** Factor de conversión de kilojulios a kilocalorías */
const KJ_PER_KCAL = 4.184;

const unitOf = (nutrient: UsdaNutrient): string =>
  (nutrient.unitName ?? '').toUpperCase();

/**
 * La USDA devuelve dos nutrientes llamados "Energy" por alimento: uno en
 * kcal y otro en kJ, en orden arbitrario. Hay que elegir el de kcal
 * explícitamente; si solo viene en kJ, se convierte.
 */
export function getEnergyKcal(nutrients: UsdaNutrient[]): number | null {
  const energies = nutrients.filter((n) => n.nutrientName === 'Energy');
  if (energies.length === 0) {
    // Los alimentos "Foundation" no traen "Energy": la dan calculada con
    // factores de Atwater. Los específicos del alimento son los más precisos.
    const atwater =
      nutrients.find(
        (n) => n.nutrientName === 'Energy (Atwater Specific Factors)',
      ) ??
      nutrients.find(
        (n) => n.nutrientName === 'Energy (Atwater General Factors)',
      );
    return atwater?.value ?? null;
  }

  const kcal = energies.find((n) => unitOf(n) === 'KCAL');
  if (kcal) return kcal.value;

  const kj = energies.find((n) => unitOf(n) === 'KJ');
  if (kj) return Math.round((kj.value / KJ_PER_KCAL) * 10) / 10;

  // Sin unidad (fixtures o datos antiguos): se asume kcal
  return energies[0].value;
}

export function mapFood(food: UsdaSearchFood): FoodSearchResult {
  const nutrients = food.foodNutrients ?? [];

  const getNutrient = (name: string): number | null =>
    nutrients.find((nutrient) => nutrient.nutrientName === name)?.value ?? null;

  return {
    fdcId: food.fdcId,
    name: food.description,
    calories: getEnergyKcal(nutrients),
    protein: getNutrient('Protein'),
    carbohydrates:
      getNutrient('Carbohydrate, by difference') ??
      getNutrient('Carbohydrate, by summation'),
    fat: getNutrient('Total lipid (fat)'),
  };
}
