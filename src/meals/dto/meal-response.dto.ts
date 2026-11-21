import type { NutritionTotals } from 'src/nutrition/nutrition-calculation.service';

/** Alimento guardado, con los nutrientes ya escalados a sus gramos */
export interface MealFoodResponse {
  id: string;
  name: string;
  usdaMatch: string | null;
  fdcId: number | null;
  grams: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  confidence: number | null;
}

/** Comida del historial. Misma forma (foods + totals) que el análisis. */
export interface MealResponse {
  id: string;
  eatenAt: string;
  mealType: string | null;
  source: string;
  foods: MealFoodResponse[];
  totals: NutritionTotals;
}
