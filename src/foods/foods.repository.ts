import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SUPABASE_CLIENT } from 'src/supabase/supabase.constants';
import type { AppSupabaseClient } from 'src/supabase/supabase.provider';
import type { Tables, TablesInsert } from 'src/supabase/database.types';

export type FoodAliasRow = Tables<'food_aliases'>;
export type FoodAliasInsert = TablesInsert<'food_aliases'>;

/** Escapa los comodines de LIKE para buscar el texto tal cual */
const escapeLike = (value: string): string =>
  value.replace(/[\\%_]/g, (char) => `\\${char}`);

@Injectable()
export class FoodsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: AppSupabaseClient,
  ) {}

  async findAlias(nameNormalized: string): Promise<FoodAliasRow | null> {
    const { data, error } = await this.supabase
      .from('food_aliases')
      .select('*')
      .eq('name_normalized', nameNormalized)
      .maybeSingle();
    if (error) throw this.wrap('findAlias', error);
    return data;
  }

  /** Guarda los alias que aún no existan; los ya guardados no se tocan. */
  async saveAliases(aliases: FoodAliasInsert[]): Promise<void> {
    if (aliases.length === 0) return;
    const { error } = await this.supabase.from('food_aliases').upsert(aliases, {
      onConflict: 'name_normalized',
      ignoreDuplicates: true,
    });
    if (error) throw this.wrap('saveAliases', error);
  }

  /**
   * Nombres de alimentos que el usuario ya ha guardado y que contienen el
   * texto, del más reciente al más antiguo. Puede traer repetidos.
   */
  async findUserFoodNames(
    userId: string,
    text: string,
    limit: number,
  ): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('meal_items')
      .select('name, meals!inner(user_id)')
      .eq('meals.user_id', userId)
      .not('fdc_id', 'is', null)
      .ilike('name', `%${escapeLike(text)}%`)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw this.wrap('findUserFoodNames', error);
    return (data ?? []).map((row) => row.name);
  }

  private wrap(operation: string, error: { message: string }): Error {
    return new InternalServerErrorException(
      `foods.${operation} failed: ${error.message}`,
    );
  }
}
