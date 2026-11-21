import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SUPABASE_CLIENT } from 'src/supabase/supabase.constants';
import type { AppSupabaseClient } from 'src/supabase/supabase.provider';
import type { Tables, TablesUpdate } from 'src/supabase/database.types';

export type ProfileRow = Tables<'profiles'>;
export type ProfileUpdate = TablesUpdate<'profiles'>;

@Injectable()
export class ProfilesRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: AppSupabaseClient,
  ) {}

  async findProfile(userId: string): Promise<ProfileRow | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw this.wrap('findProfile', error);
    return data;
  }

  /** Actualiza el perfil y lo devuelve; null si el usuario no tiene perfil. */
  async updateProfile(
    userId: string,
    changes: ProfileUpdate,
  ): Promise<ProfileRow | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .update(changes)
      .eq('id', userId)
      .select('*')
      .maybeSingle();
    if (error) throw this.wrap('updateProfile', error);
    return data;
  }

  private wrap(operation: string, error: { message: string }): Error {
    return new InternalServerErrorException(
      `profiles.${operation} failed: ${error.message}`,
    );
  }
}
