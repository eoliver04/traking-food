import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SUPABASE_CLIENT } from 'src/supabase/supabase.constants';
import type { AppSupabaseClient } from 'src/supabase/supabase.provider';
import type { Tables, TablesInsert } from 'src/supabase/database.types';

export type MealRow = Tables<'meals'>;
export type MealItemRow = Tables<'meal_items'>;
export type MealInsert = TablesInsert<'meals'>;
/** El repositorio pone `meal_id` al insertar */
export type MealItemInsert = Omit<TablesInsert<'meal_items'>, 'meal_id'>;
export type MealWithItems = MealRow & { meal_items: MealItemRow[] };

export interface ListMealsFilter {
  from?: string;
  to?: string;
  limit: number;
}

const MEAL_WITH_ITEMS = '*, meal_items(*)';

@Injectable()
export class MealsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: AppSupabaseClient,
  ) {}

  /**
   * Inserta la comida y sus alimentos. supabase-js no tiene transacciones:
   * si fallan los alimentos se borra la comida para no dejarla vacía.
   * Los totales de `meals` los calcula el trigger de `meal_items`, por eso
   * se relee la comida al final.
   */
  async createMeal(
    meal: MealInsert,
    items: MealItemInsert[],
  ): Promise<MealWithItems> {
    const { data: created, error: mealError } = await this.supabase
      .from('meals')
      .insert(meal)
      .select('id')
      .single();
    if (mealError) throw this.wrap('createMeal', mealError);

    const { error: itemsError } = await this.supabase
      .from('meal_items')
      .insert(items.map((item) => ({ ...item, meal_id: created.id })));
    if (itemsError) {
      await this.supabase.from('meals').delete().eq('id', created.id);
      throw this.wrap('createMeal(items)', itemsError);
    }

    const { data, error } = await this.supabase
      .from('meals')
      .select(MEAL_WITH_ITEMS)
      .eq('id', created.id)
      .order('position', { referencedTable: 'meal_items' })
      .single();
    if (error) throw this.wrap('createMeal(read)', error);
    return data;
  }

  /** Comidas del usuario, de la más reciente a la más antigua. */
  async listMeals(
    userId: string,
    filter: ListMealsFilter,
  ): Promise<MealWithItems[]> {
    let query = this.supabase
      .from('meals')
      .select(MEAL_WITH_ITEMS)
      .eq('user_id', userId);
    if (filter.from) query = query.gte('eaten_at', filter.from);
    if (filter.to) query = query.lt('eaten_at', filter.to);

    const { data, error } = await query
      .order('eaten_at', { ascending: false })
      .order('position', { referencedTable: 'meal_items' })
      .limit(filter.limit);
    if (error) throw this.wrap('listMeals', error);
    return data;
  }

  /** Una comida del usuario con sus alimentos, o null. */
  async findMeal(
    userId: string,
    mealId: string,
  ): Promise<MealWithItems | null> {
    const { data, error } = await this.supabase
      .from('meals')
      .select(MEAL_WITH_ITEMS)
      .eq('id', mealId)
      .eq('user_id', userId)
      .order('position', { referencedTable: 'meal_items' })
      .maybeSingle();
    if (error) throw this.wrap('findMeal', error);
    return data;
  }

  /** Borra una comida del usuario (y sus alimentos, en cascada). */
  async deleteMeal(userId: string, mealId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('meals')
      .delete()
      .eq('id', mealId)
      .eq('user_id', userId)
      .select('id');
    if (error) throw this.wrap('deleteMeal', error);
    return data.length > 0;
  }

  private wrap(operation: string, error: { message: string }): Error {
    return new InternalServerErrorException(
      `meals.${operation} failed: ${error.message}`,
    );
  }
}
