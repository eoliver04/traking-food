import type {
  FoodInsert,
  FoodQueryInsert,
  FoodQueryRow,
  FoodRow,
} from 'src/food-catalog/food-catalog.repository';

/**
 * Sustituto en memoria de FoodCatalogRepository para los e2e: misma interfaz
 * pública, sin tocar Supabase. Crear una instancia por test => caché vacía.
 */
export class FakeFoodCatalogRepository {
  readonly foods = new Map<number, FoodRow>();
  readonly queries = new Map<string, FoodQueryRow>();

  findQuery(queryNormalized: string): Promise<FoodQueryRow | null> {
    const row = this.queries.get(queryNormalized);
    const alive = row && new Date(row.expires_at) > new Date();
    return Promise.resolve(alive ? row : null);
  }

  findFood(fdcId: number): Promise<FoodRow | null> {
    return Promise.resolve(this.foods.get(fdcId) ?? null);
  }

  upsertFood(food: FoodInsert): Promise<void> {
    this.foods.set(food.fdc_id, {
      fdc_id: food.fdc_id,
      description: food.description,
      data_type: food.data_type ?? null,
      calories: food.calories ?? null,
      protein: food.protein ?? null,
      carbohydrates: food.carbohydrates ?? null,
      fat: food.fat ?? null,
      raw: food.raw ?? null,
      fetched_at: food.fetched_at ?? new Date().toISOString(),
    });
    return Promise.resolve();
  }

  upsertQuery(query: FoodQueryInsert): Promise<void> {
    const previous = this.queries.get(query.query_normalized);
    this.queries.set(query.query_normalized, {
      query_normalized: query.query_normalized,
      fdc_id: query.fdc_id ?? null,
      score: query.score ?? null,
      candidates: query.candidates ?? [],
      hit_count: previous?.hit_count ?? 0,
      resolved_at: query.resolved_at ?? new Date().toISOString(),
      expires_at: query.expires_at,
    });
    return Promise.resolve();
  }

  incrementHit(queryNormalized: string): Promise<void> {
    const row = this.queries.get(queryNormalized);
    if (row) row.hit_count += 1;
    return Promise.resolve();
  }
}
