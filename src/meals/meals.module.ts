import { Module } from '@nestjs/common';
import { FoodCatalogModule } from 'src/food-catalog/food-catalog.module';
import { NutritionModule } from 'src/nutrition/nutrition.module';
import { MealsController } from './meals.controller';
import { MealsRepository } from './meals.repository';
import { MealsService } from './meals.service';

// SUPABASE_CLIENT llega de SupabaseModule, que es @Global
@Module({
  imports: [FoodCatalogModule, NutritionModule],
  controllers: [MealsController],
  providers: [MealsRepository, MealsService],
})
export class MealsModule {}
