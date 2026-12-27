import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { FoodCatalogService } from 'src/food-catalog/food-catalog.service';
import type { FoodDescription } from 'src/food-recognition/dto/food-identification.dto';
import { FoodRecognitionService } from 'src/food-recognition/food-recognition.service';
import type { FoodSearchResult } from 'src/nutrition/dto/nutrition-values.dto';
import { NutritionCalculationService } from 'src/nutrition/nutrition-calculation.service';
import type { ResolvedFoodResponse } from './dto/food-response.dto';
import type { ResolveFoodInput } from './dto/resolve-food.dto';
import { matchCoverage } from 'src/food-catalog/utils/pick-candidate';
import { FoodAliasInsert, FoodsRepository } from './foods.repository';
import { displayName, normalizeName } from './utils/normalize-name';

const MAX_SUGGESTIONS = 8;
/** Filas que se leen para sacar las sugerencias sin repetidos */
const SUGGESTION_SCAN = 60;

/** Alimento ya identificado en una foto, con el nombre que le dio Gemini */
export interface KnownFood {
  name: string;
  usdaQuery: string;
  isBeverage: boolean;
}

/**
 * El alimento elegido comparte al menos una palabra con lo que se buscaba.
 * Si no comparte ninguna, la USDA no tiene ese alimento y devolvió otro.
 */
const isPlausible = (usdaQuery: string, food: FoodSearchResult): boolean =>
  matchCoverage(usdaQuery, food.name) > 0;

interface Match {
  food: FoodSearchResult;
  usdaQuery: string | null;
}

@Injectable()
export class FoodsService {
  private readonly logger = new Logger(FoodsService.name);

  constructor(
    private readonly repository: FoodsRepository,
    private readonly foodCatalogService: FoodCatalogService,
    private readonly foodRecognitionService: FoodRecognitionService,
    private readonly nutritionCalculationService: NutritionCalculationService,
  ) {}

  /**
   * Convierte un nombre escrito por el usuario en un alimento con sus
   * nutrientes para los gramos indicados. Gemini solo interviene la primera
   * vez que aparece un nombre:
   *   1. alias ya traducido (food_aliases), que también alimentan los
   *      análisis de fotos
   *   2. Gemini traduce el nombre y se guarda como alias
   * El alias guarda el término de búsqueda, no el alimento: así una mejora
   * en la elección del alimento de la USDA llega también a los nombres ya
   * conocidos.
   */
  async resolve(input: ResolveFoodInput): Promise<ResolvedFoodResponse> {
    const key = normalizeName(input.name);
    if (!key) throw new UnprocessableEntityException('Food not recognized');

    const match =
      (await this.fromAlias(key)) ?? (await this.fromGemini(key, input.name));

    const { foods } = this.nutritionCalculationService.calculateNutrition({
      foods: [
        {
          name: displayName(input.name),
          estimatedGrams: input.grams,
          // Lo ha escrito el usuario: no hay estimación del modelo
          confidence: 1,
          nutrition: [match.food],
        },
      ],
    });

    return { ...foods[0], usdaQuery: match.usdaQuery };
  }

  /**
   * Apunta los nombres que Gemini dio a los alimentos de una foto, con su
   * término de búsqueda. Así escribir luego ese nombre a mano no cuesta
   * otra llamada a Gemini. Nunca falla: es solo un ahorro.
   */
  async remember(foods: KnownFood[]): Promise<void> {
    const aliases = new Map<string, FoodAliasInsert>();
    for (const food of foods) {
      const key = normalizeName(food.name);
      const usdaQuery = food.usdaQuery.trim();
      if (!key || !usdaQuery || aliases.has(key)) continue;
      aliases.set(key, {
        name_normalized: key,
        display_name: displayName(food.name.trim()),
        usda_query: usdaQuery,
        is_beverage: food.isBeverage,
      });
    }
    await this.safely('alias write', () =>
      this.repository.saveAliases([...aliases.values()]),
    );
  }

  /** Nombres que el usuario ya ha guardado y que contienen el texto. */
  async suggest(userId: string, text: string): Promise<string[]> {
    const names = await this.repository.findUserFoodNames(
      userId,
      text,
      SUGGESTION_SCAN,
    );
    const unique = new Map<string, string>();
    for (const name of names) {
      const key = normalizeName(name);
      if (key && !unique.has(key)) unique.set(key, name);
    }
    return [...unique.values()].slice(0, MAX_SUGGESTIONS);
  }

  private async fromAlias(key: string): Promise<Match | null> {
    const alias = await this.safely('alias read', () =>
      this.repository.findAlias(key),
    );
    if (!alias) return null;

    const food = await this.foodCatalogService.resolve(alias.usda_query, {
      isBeverage: alias.is_beverage,
    });
    return food && isPlausible(alias.usda_query, food)
      ? { food, usdaQuery: alias.usda_query }
      : null;
  }

  private async fromGemini(key: string, name: string): Promise<Match> {
    let description: FoodDescription | null;
    try {
      description = await this.foodRecognitionService.describeFood(name);
    } catch (error) {
      // Gemini saturado o caído: es temporal, se puede reintentar
      this.logger.error(
        `Gemini failed describing a food: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException('Food lookup unavailable');
    }
    if (!description) {
      throw new UnprocessableEntityException('Food not recognized');
    }

    const food = await this.foodCatalogService.resolve(description.usdaQuery, {
      isBeverage: description.isBeverage,
    });
    // Mejor decir que no se encuentra que añadir otro alimento distinto
    if (!food || !isPlausible(description.usdaQuery, food)) {
      throw new NotFoundException('Food not found');
    }

    // Solo se guarda lo que acabó en un alimento, para no repetir a Gemini
    await this.safely('alias write', () =>
      this.repository.saveAliases([
        {
          name_normalized: key,
          display_name: displayName(name),
          usda_query: description.usdaQuery,
          is_beverage: description.isBeverage,
        },
      ]),
    );

    return { food, usdaQuery: description.usdaQuery };
  }

  /**
   * El diccionario es un ahorro, no un requisito: si falla (o la tabla aún
   * no existe) se sigue adelante como si no hubiera dato.
   */
  private async safely<T>(
    what: string,
    action: () => Promise<T>,
  ): Promise<T | null> {
    try {
      return await action();
    } catch (error) {
      this.logger.error(
        `Foods ${what} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }
}
