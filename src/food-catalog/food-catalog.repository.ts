import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SUPABASE_CLIENT } from 'src/supabase/supabase.constants';
import type { AppSupabaseClient } from 'src/supabase/supabase.provider';
import type { Tables, TablesInsert } from 'src/supabase/database.types';

export type FoodRow = Tables<'foods'>;
export type FoodQueryRow = Tables<'food_queries'>;
export type FoodInsert = TablesInsert<'foods'>;
export type FoodQueryInsert = TablesInsert<'food_queries'>;

@Injectable()
export class FoodCatalogRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: AppSupabaseClient,
  ) {}

  /** Query cacheada y no caducada, o null. */
  async findQuery(queryNormalized: string): Promise<FoodQueryRow | null> {
    const { data, error } = await this.supabase
      .from('food_queries')
      .select('*')
      .eq('query_normalized', queryNormalized)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (error) throw this.wrap('findQuery', error);
    return data;
  }

  async findFood(fdcId: number): Promise<FoodRow | null> {
    const { data, error } = await this.supabase
      .from('foods')
      .select('*')
      .eq('fdc_id', fdcId)
      .maybeSingle();
    if (error) throw this.wrap('findFood', error);
    return data;
  }

  async upsertFood(food: FoodInsert): Promise<void> {
    const { error } = await this.supabase
      .from('foods')
      .upsert(food, { onConflict: 'fdc_id' });
    if (error) throw this.wrap('upsertFood', error);
  }

  async upsertQuery(query: FoodQueryInsert): Promise<void> {
    const { error } = await this.supabase
      .from('food_queries')
      .upsert(query, { onConflict: 'query_normalized' });
    if (error) throw this.wrap('upsertQuery', error);
  }

  async incrementHit(queryNormalized: string): Promise<void> {
    const { error } = await this.supabase.rpc('increment_query_hit', {
      p_query: queryNormalized,
    });
    if (error) throw this.wrap('incrementHit', error);
  }

  private wrap(operation: string, error: { message: string }): Error {
    return new InternalServerErrorException(
      `food_catalog.${operation} failed: ${error.message}`,
    );
  }
}
