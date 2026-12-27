import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from 'src/auth/auth.types';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { ResolvedFoodResponse } from './dto/food-response.dto';
import { MAX_FOOD_NAME_LENGTH, parseResolveFood } from './dto/resolve-food.dto';
import { FoodsService } from './foods.service';

/** Las sugerencias se piden mientras el usuario escribe: más margen */
const SUGGEST_THROTTLE = { default: { limit: 60, ttl: 60_000 } };
const MIN_SUGGEST_LENGTH = 2;

@Controller('foods')
export class FoodsController {
  constructor(private readonly foodsService: FoodsService) {}

  /**
   * Alimento escrito a mano → alimento de la USDA con los nutrientes de los
   * gramos indicados. No guarda nada: se guarda con POST /meals.
   */
  @Post('resolve')
  @HttpCode(HttpStatus.OK)
  resolve(@Body() body: unknown): Promise<ResolvedFoodResponse> {
    return this.foodsService.resolve(parseResolveFood(body));
  }

  /** Nombres de alimentos que el usuario ya ha guardado, para autocompletar. */
  @Get('suggestions')
  @Throttle(SUGGEST_THROTTLE)
  suggestions(
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
  ): Promise<string[]> {
    const text = (q ?? '').trim();
    if (text.length > MAX_FOOD_NAME_LENGTH) {
      throw new BadRequestException(
        `q must be at most ${MAX_FOOD_NAME_LENGTH} characters`,
      );
    }
    if (text.length < MIN_SUGGEST_LENGTH) return Promise.resolve([]);
    return this.foodsService.suggest(user.id, text);
  }
}
