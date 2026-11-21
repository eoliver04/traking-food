import type {
  ProfileRow,
  ProfileUpdate,
} from 'src/profiles/profiles.repository';

/** Sustituto en memoria de ProfilesRepository para los e2e. */
export class FakeProfilesRepository {
  readonly profiles = new Map<string, ProfileRow>();

  /** Crea el perfil con los valores por defecto de la tabla, como el trigger. */
  seed(userId: string, name = ''): ProfileRow {
    const now = new Date().toISOString();
    const row: ProfileRow = {
      id: userId,
      name,
      daily_calorie_goal: 2000,
      protein_goal: 100,
      carbs_goal: 250,
      fat_goal: 65,
      timezone: 'Europe/Madrid',
      created_at: now,
      updated_at: now,
    };
    this.profiles.set(userId, row);
    return row;
  }

  findProfile(userId: string): Promise<ProfileRow | null> {
    return Promise.resolve(this.profiles.get(userId) ?? null);
  }

  updateProfile(
    userId: string,
    changes: ProfileUpdate,
  ): Promise<ProfileRow | null> {
    const current = this.profiles.get(userId);
    if (!current) return Promise.resolve(null);
    const updated = { ...current, ...changes };
    this.profiles.set(userId, updated);
    return Promise.resolve(updated);
  }
}
