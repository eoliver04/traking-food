import type {
  ListMealsFilter,
  MealInsert,
  MealItemInsert,
  MealItemRow,
  MealWithItems,
} from 'src/meals/meals.repository';

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * Sustituto en memoria de MealsRepository para los e2e: misma interfaz
 * pública, sin tocar Supabase. Suma los totales como el trigger de la BD.
 */
export class FakeMealsRepository {
  readonly meals: MealWithItems[] = [];
  private sequence = 0;

  createMeal(
    meal: MealInsert,
    items: MealItemInsert[],
  ): Promise<MealWithItems> {
    const now = new Date().toISOString();
    // UUID válido: DELETE /meals/:id lo exige
    const mealId = `00000000-0000-4000-8000-${String(++this.sequence).padStart(12, '0')}`;

    const mealItems = items.map((item, index): MealItemRow => ({
      id: `${mealId}-item-${index}`,
      meal_id: mealId,
      position: item.position ?? index,
      name: item.name ?? '',
      usda_query: item.usda_query ?? null,
      fdc_id: item.fdc_id ?? null,
      usda_match: item.usda_match ?? null,
      grams: item.grams,
      calories: item.calories,
      protein: item.protein,
      carbohydrates: item.carbohydrates,
      fat: item.fat,
      confidence: item.confidence ?? null,
      created_at: now,
    }));
    const sum = (key: 'calories' | 'protein' | 'carbohydrates' | 'fat') =>
      round1(mealItems.reduce((total, item) => total + item[key], 0));

    const created: MealWithItems = {
      id: mealId,
      user_id: meal.user_id,
      eaten_at: meal.eaten_at ?? now,
      meal_type: meal.meal_type ?? null,
      source: meal.source ?? 'photo',
      model: meal.model ?? null,
      calories: sum('calories'),
      protein: sum('protein'),
      carbohydrates: sum('carbohydrates'),
      fat: sum('fat'),
      created_at: now,
      updated_at: now,
      meal_items: mealItems,
    };
    this.meals.push(created);
    return Promise.resolve(created);
  }

  listMeals(userId: string, filter: ListMealsFilter): Promise<MealWithItems[]> {
    const { from, to, limit } = filter;
    const result = this.meals
      .filter((meal) => meal.user_id === userId)
      .filter((meal) => !from || meal.eaten_at >= from)
      .filter((meal) => !to || meal.eaten_at < to)
      .sort((a, b) => b.eaten_at.localeCompare(a.eaten_at))
      .slice(0, limit);
    return Promise.resolve(result);
  }

  findMeal(userId: string, mealId: string): Promise<MealWithItems | null> {
    const meal = this.meals.find(
      (item) => item.id === mealId && item.user_id === userId,
    );
    return Promise.resolve(meal ?? null);
  }

  deleteMeal(userId: string, mealId: string): Promise<boolean> {
    const index = this.meals.findIndex(
      (meal) => meal.id === mealId && meal.user_id === userId,
    );
    if (index === -1) return Promise.resolve(false);
    this.meals.splice(index, 1);
    return Promise.resolve(true);
  }
}
