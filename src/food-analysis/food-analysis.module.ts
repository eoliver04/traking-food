import { Module } from '@nestjs/common';
import { FoodCatalogModule } from 'src/food-catalog/food-catalog.module';
import { FoodRecognitionModule } from 'src/food-recognition/food-recognition.module';
import { NutritionModule } from 'src/nutrition/nutrition.module';
import { FoodAnalysisService } from './food-analysis.service';
import { FoodAnalysisController } from './food-analysis.controller';

@Module({
  imports: [FoodRecognitionModule, NutritionModule, FoodCatalogModule],
  controllers: [FoodAnalysisController],
  providers: [FoodAnalysisService],
})
export class FoodAnalysisModule {}
