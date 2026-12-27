import type { NutritionDetail } from 'src/nutrition/nutrition-calculation.service';

/**
 * Alimento añadido a mano, con la misma forma que cada alimento del análisis
 * de una foto, para que la app lo trate igual.
 */
export interface ResolvedFoodResponse extends NutritionDetail {
  /** Término con el que se buscó en la USDA */
  usdaQuery: string | null;
}
