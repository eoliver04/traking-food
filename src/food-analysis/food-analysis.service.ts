import { Injectable, Logger } from '@nestjs/common';
import { FoodCatalogService } from 'src/food-catalog/food-catalog.service';
import { FoodRecognitionService } from 'src/food-recognition/food-recognition.service';
import { FoodsService, KnownFood } from 'src/foods/foods.service';
import {
  NutritionCalculationService,
  NutritionAnalysisResult,
  NutritionDataInput,
} from 'src/nutrition/nutrition-calculation.service';

@Injectable()
export class FoodAnalysisService {
  private readonly logger = new Logger(FoodAnalysisService.name);

  constructor(
    private readonly foodRecognitionService: FoodRecognitionService,
    private readonly foodCatalogService: FoodCatalogService,
    private readonly nutritionCalculationService: NutritionCalculationService,
    private readonly foodsService: FoodsService,
  ) {}

  // El análisis no guarda nada: la comida se guarda después con POST /meals,
  // cuando el usuario confirma los gramos.
  async analyzeFood(
    _userId: string,
    imageBuffer: Buffer,
  ): Promise<NutritionAnalysisResult> {
    // 1. Gemini identifica los alimentos y genera el término en inglés
    const identification =
      await this.foodRecognitionService.identifyFoods(imageBuffer);

    if (identification.foods.length === 0) {
      this.logger.warn('No food items identified in image');
      return {
        foods: [],
        totals: { calories: 0, protein: 0, carbohydrates: 0, fat: 0 },
      };
    }

    // 2. Resolvemos cada alimento: caché (Supabase) o, si no está, USDA
    const known: KnownFood[] = [];
    const foods = await Promise.all(
      identification.foods.map(async (food): Promise<NutritionDataInput> => {
        const match = await this.foodCatalogService.resolve(food.usdaQuery, {
          isBeverage: food.isBeverage,
        });

        if (match) {
          known.push({
            name: food.name,
            usdaQuery: food.usdaQuery,
            isBeverage: food.isBeverage === true,
          });
        }

        return {
          name: food.name,
          estimatedGrams: food.estimatedGrams,
          confidence: food.confidence,
          nutrition: match ? [match] : [],
        };
      }),
    );

    // Los nombres reconocidos quedan apuntados para poder añadirlos a mano
    // más adelante sin volver a preguntar a Gemini.
    await this.foodsService.remember(known);

    // 3. Calculamos los nutrientes según los gramos estimados
    return this.nutritionCalculationService.calculateNutrition({ foods });
  }
}
