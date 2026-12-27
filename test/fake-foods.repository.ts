import type { FoodAliasInsert, FoodAliasRow } from 'src/foods/foods.repository';

interface SavedItem {
  userId: string;
  name: string;
  fdcId: number | null;
}

/**
 * Sustituto en memoria de FoodsRepository para los e2e: misma interfaz
 * pública, sin tocar Supabase.
 */
export class FakeFoodsRepository {
  readonly aliases = new Map<string, FoodAliasRow>();
  /** Alimentos de comidas ya guardadas, del más antiguo al más reciente */
  readonly savedItems: SavedItem[] = [];

  findAlias(nameNormalized: string): Promise<FoodAliasRow | null> {
    return Promise.resolve(this.aliases.get(nameNormalized) ?? null);
  }

  saveAliases(aliases: FoodAliasInsert[]): Promise<void> {
    for (const alias of aliases) {
      // Como en la BD: el alias que ya existe no se sobrescribe
      if (this.aliases.has(alias.name_normalized)) continue;
      this.aliases.set(alias.name_normalized, {
        name_normalized: alias.name_normalized,
        display_name: alias.display_name,
        usda_query: alias.usda_query,
        is_beverage: alias.is_beverage ?? false,
        created_at: alias.created_at ?? new Date().toISOString(),
      });
    }
    return Promise.resolve();
  }

  findUserFoodNames(
    userId: string,
    text: string,
    limit: number,
  ): Promise<string[]> {
    const names = [...this.savedItems]
      .reverse()
      .filter(
        (item) =>
          item.userId === userId &&
          item.fdcId !== null &&
          item.name.toLowerCase().includes(text.toLowerCase()),
      )
      .slice(0, limit)
      .map((item) => item.name);
    return Promise.resolve(names);
  }
}
