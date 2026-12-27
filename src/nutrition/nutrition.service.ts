import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FoodCandidate,
  FoodSearchResult,
  UsdaSearchFood,
} from './dto/nutrition-values.dto';
import { mapFood } from './utils/map-food';

const USDA_BASE_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const REQUEST_TIMEOUT_MS = 10_000;
const PAGE_SIZE = 3;
/** Candidatos entre los que se elige al resolver un alimento */
const CANDIDATE_PAGE_SIZE = 8;

@Injectable()
export class NutritionService {
  private readonly logger = new Logger(NutritionService.name);

  constructor(private readonly configService: ConfigService) {}

  async getNutritionData(queryInEnglish: string): Promise<FoodSearchResult[]> {
    const foods = await this.searchWithFallback(queryInEnglish, PAGE_SIZE);
    return foods.map(mapFood);
  }

  /** Como getNutritionData, pero con más resultados y su categoría USDA. */
  async getCandidates(queryInEnglish: string): Promise<FoodCandidate[]> {
    const foods = await this.searchWithFallback(
      queryInEnglish,
      CANDIDATE_PAGE_SIZE,
    );
    return foods.map((food) => ({
      ...mapFood(food),
      category: food.foodCategory ?? null,
    }));
  }

  private async searchWithFallback(
    queryInEnglish: string,
    pageSize: number,
  ): Promise<UsdaSearchFood[]> {
    if (
      !queryInEnglish ||
      queryInEnglish.trim() === '' ||
      queryInEnglish === 'desconocido'
    ) {
      return [];
    }

    const cleanQuery = queryInEnglish.trim();
    const apiKey = this.configService.getOrThrow<string>('FOOD_API');

    // 1. Intento estricto (alimentos base no procesados)
    let results = await this.search(
      cleanQuery,
      apiKey,
      pageSize,
      'Foundation,SR Legacy',
    );

    // 2. Fallback: Si no encuentra nada, busca en todas las categorías de USDA
    if (results.length === 0) {
      results = await this.search(cleanQuery, apiKey, pageSize);
    }

    if (results.length === 0) {
      this.logger.warn(`No USDA results for query: "${queryInEnglish}"`);
    }

    return results;
  }

  private async search(
    query: string,
    apiKey: string,
    pageSize: number,
    dataType?: string,
  ): Promise<UsdaSearchFood[]> {
    const params = new URLSearchParams({
      query,
      api_key: apiKey,
      pageSize: String(pageSize),
    });
    if (dataType) {
      params.set('dataType', dataType);
    }

    let response: Response;
    try {
      response = await fetch(`${USDA_BASE_URL}?${params}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(
        `USDA request failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }

    if (!response.ok) {
      this.logger.error(
        `USDA search failed with status ${response.status} for query: "${query}"`,
      );
      return [];
    }

    let data: { foods?: UsdaSearchFood[] };
    try {
      data = (await response.json()) as { foods?: UsdaSearchFood[] };
    } catch (error) {
      this.logger.error(
        `USDA returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }

    return data.foods ?? [];
  }
}
