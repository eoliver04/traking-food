import { Module } from '@nestjs/common';
import { NutritionModule } from 'src/nutrition/nutrition.module';
import { FoodCatalogRepository } from './food-catalog.repository';
import { FoodCatalogService } from './food-catalog.service';

// SUPABASE_CLIENT llega de SupabaseModule, que es @Global
@Module({
  imports: [NutritionModule],
  providers: [FoodCatalogRepository, FoodCatalogService],
  exports: [FoodCatalogService],
})
export class FoodCatalogModule {}
