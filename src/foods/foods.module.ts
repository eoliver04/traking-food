import { Module } from '@nestjs/common';
import { FoodCatalogModule } from 'src/food-catalog/food-catalog.module';
import { FoodRecognitionModule } from 'src/food-recognition/food-recognition.module';
import { NutritionModule } from 'src/nutrition/nutrition.module';
import { FoodsController } from './foods.controller';
import { FoodsRepository } from './foods.repository';
import { FoodsService } from './foods.service';

// SUPABASE_CLIENT llega de SupabaseModule, que es @Global
@Module({
  imports: [FoodCatalogModule, FoodRecognitionModule, NutritionModule],
  controllers: [FoodsController],
  providers: [FoodsRepository, FoodsService],
  exports: [FoodsService],
})
export class FoodsModule {}
