import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FoodCatalogService } from 'src/food-catalog/food-catalog.service';
import type { FoodSearchResult } from 'src/nutrition/dto/nutrition-values.dto';
import { NutritionCalculationService } from 'src/nutrition/nutrition-calculation.service';
import type { CreateMealInput } from './dto/create-meal.dto';
import type { MealResponse } from './dto/meal-response.dto';
import {
  ListMealsFilter,
  MealsRepository,
  MealWithItems,
} from './meals.repository';

@Injectable()
export class MealsService {
  constructor(
    private readonly repository: MealsRepository,
    private readonly foodCatalogService: FoodCatalogService,
    private readonly nutritionCalculationService: NutritionCalculationService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Guarda una comida con los gramos que confirmó el usuario.
   * No se fía de los nutrientes del cliente: los recalcula a partir del
   * alimento cacheado en `foods` (por fdcId), sin volver a Gemini ni a la USDA.
   */
  async create(userId: string, input: CreateMealInput): Promise<MealResponse> {
    const catalog = await this.loadFoods(input);

    const { foods } = this.nutritionCalculationService.calculateNutrition({
      foods: input.items.map((item) => {
        const food = item.fdcId === null ? undefined : catalog.get(item.fdcId);
        return {
          name: item.name,
          estimatedGrams: item.grams,
          confidence: item.confidence ?? 0,
          nutrition: food ? [food] : [],
        };
      }),
    });

    const meal = await this.repository.createMeal(
      {
        user_id: userId,
        meal_type: input.mealType,
        source: input.source,
        model:
          input.source === 'photo'
            ? (this.configService.get<string>('GEMINI_MODEL') ?? null)
            : null,
        // Sin fecha => default now() de la base de datos
        ...(input.eatenAt ? { eaten_at: input.eatenAt } : {}),
      },
      foods.map((food, position) => ({
        position,
        name: food.name,
        usda_query: input.items[position].usdaQuery,
        fdc_id: food.fdcId,
        usda_match: food.usdaMatch,
        grams: food.grams,
        calories: food.calories,
        protein: food.protein,
        carbohydrates: food.carbohydrates,
        fat: food.fat,
        confidence: input.items[position].confidence,
      })),
    );

    return toResponse(meal);
  }

  async list(userId: string, filter: ListMealsFilter): Promise<MealResponse[]> {
    const meals = await this.repository.listMeals(userId, filter);
    return meals.map(toResponse);
  }

  /** Una comida del usuario; 404 si no existe o es de otro usuario. */
  async get(userId: string, mealId: string): Promise<MealResponse> {
    const meal = await this.repository.findMeal(userId, mealId);
    if (!meal) throw new NotFoundException('Meal not found');
    return toResponse(meal);
  }

  /** Borra una comida del usuario; 404 si no existe o es de otro usuario. */
  async remove(userId: string, mealId: string): Promise<void> {
    const deleted = await this.repository.deleteMeal(userId, mealId);
    if (!deleted) throw new NotFoundException('Meal not found');
  }

  /** Lee de `foods` los alimentos de la comida; 400 si alguno no existe. */
  private async loadFoods(
    input: CreateMealInput,
  ): Promise<Map<number, FoodSearchResult>> {
    const ids = [
      ...new Set(
        input.items
          .map((item) => item.fdcId)
          .filter((id): id is number => id !== null),
      ),
    ];
    const found = await Promise.all(
      ids.map((id) => this.foodCatalogService.getFood(id)),
    );

    const unknown = ids.filter((_, index) => found[index] === null);
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown fdcId: ${unknown.join(', ')}`);
    }

    return new Map(
      found
        .filter((food): food is FoodSearchResult => food !== null)
        .map((food) => [food.fdcId, food]),
    );
  }
}

function toResponse(meal: MealWithItems): MealResponse {
  return {
    id: meal.id,
    eatenAt: meal.eaten_at,
    mealType: meal.meal_type,
    source: meal.source,
    foods: meal.meal_items.map((item) => ({
      id: item.id,
      name: item.name,
      usdaMatch: item.usda_match,
      fdcId: item.fdc_id,
      grams: item.grams,
      calories: item.calories,
      protein: item.protein,
      carbohydrates: item.carbohydrates,
      fat: item.fat,
      confidence: item.confidence,
    })),
    totals: {
      calories: meal.calories,
      protein: meal.protein,
      carbohydrates: meal.carbohydrates,
      fat: meal.fat,
    },
  };
}
