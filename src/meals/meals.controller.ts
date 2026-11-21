import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from 'src/auth/auth.types';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { parseCreateMeal } from './dto/create-meal.dto';
import type { MealResponse } from './dto/meal-response.dto';
import { MealsService } from './meals.service';

/**
 * Las lecturas del historial se repiten cada vez que la app abre la pantalla
 * de inicio: se les da más margen que al límite global (10/min), pensado
 * para el análisis de fotos, que es la operación cara.
 */
const READ_THROTTLE = { default: { limit: 60, ttl: 60_000 } };

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const parseDate = (value: string | undefined, field: string) => {
  if (value === undefined || value === '') return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${field} must be an ISO 8601 date`);
  }
  return date.toISOString();
};

const parseLimit = (value: string | undefined): number => {
  if (value === undefined || value === '') return DEFAULT_LIMIT;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new BadRequestException(
      `limit must be an integer between 1 and ${MAX_LIMIT}`,
    );
  }
  return limit;
};

@Controller('meals')
export class MealsController {
  constructor(private readonly mealsService: MealsService) {}

  /** Guarda una comida con los gramos confirmados por el usuario. */
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<MealResponse> {
    return this.mealsService.create(user.id, parseCreateMeal(body));
  }

  /**
   * Historial del usuario, de más reciente a más antiguo.
   * `from` (incluido) y `to` (excluido) acotan por fecha de la comida.
   */
  @Get()
  @Throttle(READ_THROTTLE)
  list(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ): Promise<MealResponse[]> {
    return this.mealsService.list(user.id, {
      from: parseDate(from, 'from'),
      to: parseDate(to, 'to'),
      limit: parseLimit(limit),
    });
  }

  /** Una comida del historial con sus alimentos. */
  @Get(':id')
  @Throttle(READ_THROTTLE)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MealResponse> {
    return this.mealsService.get(user.id, id);
  }

  /** Borra una comida del historial del usuario. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.mealsService.remove(user.id, id);
  }
}
