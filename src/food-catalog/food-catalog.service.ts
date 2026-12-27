import { Injectable, Logger } from '@nestjs/common';
import type { FoodSearchResult } from 'src/nutrition/dto/nutrition-values.dto';
import { NutritionService } from 'src/nutrition/nutrition.service';
import { FoodCatalogRepository, FoodRow } from './food-catalog.repository';
import { normalizeQuery } from './utils/normalize-query';
import { pickBestCandidate, PickOptions } from './utils/pick-candidate';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Caducidad de una búsqueda resuelta */
const QUERY_TTL_MS = 30 * DAY_MS;

@Injectable()
export class FoodCatalogService {
  private readonly logger = new Logger(FoodCatalogService.name);

  constructor(
    private readonly repository: FoodCatalogRepository,
    private readonly nutritionService: NutritionService,
  ) {}

  /** Devuelve el alimento para una query: de la caché si existe, si no de la USDA. */
  async resolve(
    query: string,
    options: PickOptions = {},
  ): Promise<FoodSearchResult | null> {
    const key = normalizeQuery(query);
    if (!key) return null;

    const cached = await this.readCache(key);
    if (cached) return cached;

    // El primer resultado de la USDA no siempre es el alimento: se puntúan
    // todos los candidatos y se queda el que mejor encaja con la búsqueda.
    const results = await this.nutritionService.getCandidates(query);
    const best = pickBestCandidate(query, results, options);
    const food = best ? toSearchResult(best) : null;
    // Las búsquedas sin resultado no se cachean: NutritionService devuelve []
    // tanto si la USDA no encuentra nada como si está caída.
    if (food) await this.writeCache(key, food, results);
    return food;
  }

  /** Alimento ya cacheado en `foods`, o null. No consulta la USDA. */
  async getFood(fdcId: number): Promise<FoodSearchResult | null> {
    const food = await this.repository.findFood(fdcId);
    return food ? toResult(food) : null;
  }

  private async readCache(key: string): Promise<FoodSearchResult | null> {
    try {
      const entry = await this.repository.findQuery(key);
      if (!entry?.fdc_id) return null;

      const food = await this.repository.findFood(entry.fdc_id);
      if (!food) return null;

      await this.repository.incrementHit(key);
      return toResult(food);
    } catch (error) {
      this.logger.error(`Cache read failed for "${key}": ${message(error)}`);
      return null;
    }
  }

  private async writeCache(
    key: string,
    food: FoodSearchResult,
    candidates: FoodSearchResult[],
  ): Promise<void> {
    const now = new Date();
    try {
      // Primero el alimento: food_queries.fdc_id es clave foránea a foods
      await this.repository.upsertFood({
        fdc_id: food.fdcId,
        description: food.name,
        calories: food.calories,
        protein: food.protein,
        carbohydrates: food.carbohydrates,
        fat: food.fat,
        fetched_at: now.toISOString(),
      });
      await this.repository.upsertQuery({
        query_normalized: key,
        fdc_id: food.fdcId,
        candidates: candidates.map((c) => ({ fdcId: c.fdcId, name: c.name })),
        resolved_at: now.toISOString(),
        expires_at: new Date(now.getTime() + QUERY_TTL_MS).toISOString(),
      });
    } catch (error) {
      this.logger.error(`Cache write failed for "${key}": ${message(error)}`);
    }
  }
}

const toSearchResult = (food: FoodSearchResult): FoodSearchResult => ({
  fdcId: food.fdcId,
  name: food.name,
  calories: food.calories,
  protein: food.protein,
  carbohydrates: food.carbohydrates,
  fat: food.fat,
});

function toResult(row: FoodRow): FoodSearchResult {
  return {
    fdcId: row.fdc_id,
    name: row.description,
    calories: row.calories,
    protein: row.protein,
    carbohydrates: row.carbohydrates,
    fat: row.fat,
  };
}

const message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
