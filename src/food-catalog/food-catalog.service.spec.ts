import { Logger } from '@nestjs/common';
import type { FoodSearchResult } from 'src/nutrition/dto/nutrition-values.dto';
import type { FoodQueryRow, FoodRow } from './food-catalog.repository';
import { FoodCatalogService } from './food-catalog.service';

const DAY_MS = 24 * 60 * 60 * 1000;

const usdaAvocado: FoodSearchResult = {
  fdcId: 171705,
  name: 'Avocados, raw, all commercial varieties',
  calories: 160,
  protein: 2,
  carbohydrates: 8.5,
  fat: 14.7,
};

const usdaAvocadoOil: FoodSearchResult = {
  fdcId: 173573,
  name: 'Oil, avocado',
  calories: 884,
  protein: 0,
  carbohydrates: 0,
  fat: 100,
};

const cachedQuery: FoodQueryRow = {
  query_normalized: 'avocado raw',
  fdc_id: 171705,
  score: null,
  candidates: [],
  hit_count: 3,
  resolved_at: '2026-11-01T00:00:00.000Z',
  expires_at: '2026-12-01T00:00:00.000Z',
};

const cachedFood: FoodRow = {
  fdc_id: 171705,
  description: 'Avocados, raw, all commercial varieties',
  data_type: null,
  calories: 160,
  protein: 2,
  carbohydrates: 8.5,
  fat: 14.7,
  raw: null,
  fetched_at: '2026-11-01T00:00:00.000Z',
};

describe('FoodCatalogService', () => {
  let service: FoodCatalogService;
  let repository: {
    findQuery: jest.Mock;
    findFood: jest.Mock;
    upsertFood: jest.Mock;
    upsertQuery: jest.Mock;
    incrementHit: jest.Mock;
  };
  let nutritionService: { getNutritionData: jest.Mock };
  let logError: jest.SpyInstance;

  beforeEach(() => {
    repository = {
      findQuery: jest.fn().mockResolvedValue(null),
      findFood: jest.fn().mockResolvedValue(null),
      upsertFood: jest.fn().mockResolvedValue(undefined),
      upsertQuery: jest.fn().mockResolvedValue(undefined),
      incrementHit: jest.fn().mockResolvedValue(undefined),
    };
    nutritionService = { getNutritionData: jest.fn().mockResolvedValue([]) };
    service = new FoodCatalogService(
      repository as never,
      nutritionService as never,
    );
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('getFood', () => {
    it('devuelve el alimento cacheado sin consultar la USDA', async () => {
      repository.findFood.mockResolvedValue(cachedFood);

      expect(await service.getFood(171705)).toEqual(usdaAvocado);
      expect(repository.findFood).toHaveBeenCalledWith(171705);
      expect(nutritionService.getNutritionData).not.toHaveBeenCalled();
    });

    it('devuelve null si el alimento no está en el catálogo', async () => {
      expect(await service.getFood(1)).toBeNull();
    });
  });

  describe('query vacía', () => {
    it.each(['', '   ', ' ,; '])(
      'devuelve null sin tocar caché ni USDA para %p',
      async (query) => {
        expect(await service.resolve(query)).toBeNull();
        expect(repository.findQuery).not.toHaveBeenCalled();
        expect(nutritionService.getNutritionData).not.toHaveBeenCalled();
      },
    );
  });

  describe('acierto de caché', () => {
    beforeEach(() => {
      repository.findQuery.mockResolvedValue(cachedQuery);
      repository.findFood.mockResolvedValue(cachedFood);
    });

    it('devuelve el alimento guardado sin llamar a la USDA', async () => {
      const result = await service.resolve('Avocado, raw');

      expect(result).toEqual(usdaAvocado);
      expect(nutritionService.getNutritionData).not.toHaveBeenCalled();
      expect(repository.upsertFood).not.toHaveBeenCalled();
      expect(repository.upsertQuery).not.toHaveBeenCalled();
    });

    it('busca con la clave normalizada y suma un hit', async () => {
      await service.resolve('  Avocado, RAW ');

      expect(repository.findQuery).toHaveBeenCalledWith('avocado raw');
      expect(repository.findFood).toHaveBeenCalledWith(171705);
      expect(repository.incrementHit).toHaveBeenCalledWith('avocado raw');
    });
  });

  describe('fallo de caché (miss)', () => {
    it('llama a la USDA con la query original y devuelve el primer resultado', async () => {
      nutritionService.getNutritionData.mockResolvedValue([
        usdaAvocado,
        usdaAvocadoOil,
      ]);

      const result = await service.resolve('Avocado, raw');

      expect(nutritionService.getNutritionData).toHaveBeenCalledWith(
        'Avocado, raw',
      );
      expect(result).toEqual(usdaAvocado);
      expect(repository.incrementHit).not.toHaveBeenCalled();
    });

    it('guarda el alimento y la búsqueda con caducidad a 30 días', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00.000Z'));
      nutritionService.getNutritionData.mockResolvedValue([
        usdaAvocado,
        usdaAvocadoOil,
      ]);

      await service.resolve('Avocado, raw');

      expect(repository.upsertFood).toHaveBeenCalledWith({
        fdc_id: 171705,
        description: 'Avocados, raw, all commercial varieties',
        calories: 160,
        protein: 2,
        carbohydrates: 8.5,
        fat: 14.7,
        fetched_at: '2026-11-15T12:00:00.000Z',
      });
      expect(repository.upsertQuery).toHaveBeenCalledWith({
        query_normalized: 'avocado raw',
        fdc_id: 171705,
        candidates: [
          { fdcId: 171705, name: 'Avocados, raw, all commercial varieties' },
          { fdcId: 173573, name: 'Oil, avocado' },
        ],
        resolved_at: '2026-11-15T12:00:00.000Z',
        expires_at: new Date(
          Date.parse('2026-11-15T12:00:00.000Z') + 30 * DAY_MS,
        ).toISOString(),
      });
    });

    it('guarda primero el alimento y después la búsqueda (clave foránea)', async () => {
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      await service.resolve('avocado raw');

      expect(repository.upsertFood.mock.invocationCallOrder[0]).toBeLessThan(
        repository.upsertQuery.mock.invocationCallOrder[0],
      );
    });

    it('no guarda nada si la USDA no devuelve resultados', async () => {
      nutritionService.getNutritionData.mockResolvedValue([]);

      expect(await service.resolve('xyzfood')).toBeNull();
      expect(repository.upsertFood).not.toHaveBeenCalled();
      expect(repository.upsertQuery).not.toHaveBeenCalled();
    });

    it('trata como miss una búsqueda cacheada sin alimento (fdc_id null)', async () => {
      repository.findQuery.mockResolvedValue({ ...cachedQuery, fdc_id: null });
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      expect(await service.resolve('avocado raw')).toEqual(usdaAvocado);
      expect(repository.findFood).not.toHaveBeenCalled();
      expect(repository.incrementHit).not.toHaveBeenCalled();
    });

    it('trata como miss una búsqueda cuyo alimento ya no está en foods', async () => {
      repository.findQuery.mockResolvedValue(cachedQuery);
      repository.findFood.mockResolvedValue(null);
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      expect(await service.resolve('avocado raw')).toEqual(usdaAvocado);
      expect(repository.incrementHit).not.toHaveBeenCalled();
      expect(repository.upsertFood).toHaveBeenCalled();
    });
  });

  describe('la caché nunca rompe el análisis', () => {
    it('si falla la lectura, sigue con la USDA y lo registra', async () => {
      repository.findQuery.mockRejectedValue(new Error('supabase down'));
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      expect(await service.resolve('avocado raw')).toEqual(usdaAvocado);
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('Cache read failed for "avocado raw"'),
      );
    });

    it('si falla incrementHit, sigue con la USDA', async () => {
      repository.findQuery.mockResolvedValue(cachedQuery);
      repository.findFood.mockResolvedValue(cachedFood);
      repository.incrementHit.mockRejectedValue(new Error('rpc failed'));
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      expect(await service.resolve('avocado raw')).toEqual(usdaAvocado);
      expect(nutritionService.getNutritionData).toHaveBeenCalled();
    });

    it('si falla la escritura, devuelve igualmente el alimento y lo registra', async () => {
      repository.upsertFood.mockRejectedValue(new Error('insert failed'));
      nutritionService.getNutritionData.mockResolvedValue([usdaAvocado]);

      expect(await service.resolve('avocado raw')).toEqual(usdaAvocado);
      expect(repository.upsertQuery).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('Cache write failed for "avocado raw"'),
      );
    });
  });
});
