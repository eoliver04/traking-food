import { InternalServerErrorException } from '@nestjs/common';
import { FoodCatalogRepository } from './food-catalog.repository';

type SupabaseResult = { data?: unknown; error: { message: string } | null };

/**
 * Doble del cliente de Supabase: cada método del query builder se devuelve a
 * sí mismo, y los terminales (maybeSingle / upsert / rpc) resuelven `result`.
 */
const createSupabaseMock = (result: SupabaseResult) => {
  const builder = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    gt: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue(result),
    upsert: jest.fn().mockResolvedValue(result),
  };
  const client = {
    from: jest.fn().mockReturnValue(builder),
    rpc: jest.fn().mockResolvedValue(result),
  };
  return { client, builder };
};

const setup = (result: SupabaseResult) => {
  const { client, builder } = createSupabaseMock(result);
  const repository = new FoodCatalogRepository(client as never);
  return { repository, client, builder };
};

const dbError = { message: 'connection refused' };

describe('FoodCatalogRepository', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('findQuery', () => {
    it('filtra por clave y por caducidad posterior a ahora', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00.000Z'));
      const row = { query_normalized: 'avocado raw', fdc_id: 1 };
      const { repository, client, builder } = setup({ data: row, error: null });

      expect(await repository.findQuery('avocado raw')).toBe(row);
      expect(client.from).toHaveBeenCalledWith('food_queries');
      expect(builder.eq).toHaveBeenCalledWith(
        'query_normalized',
        'avocado raw',
      );
      expect(builder.gt).toHaveBeenCalledWith(
        'expires_at',
        '2026-11-15T12:00:00.000Z',
      );
    });

    it('devuelve null si no hay fila', async () => {
      const { repository } = setup({ data: null, error: null });
      expect(await repository.findQuery('nope')).toBeNull();
    });
  });

  describe('findFood', () => {
    it('busca en foods por fdc_id', async () => {
      const row = { fdc_id: 171705, description: 'Avocados, raw' };
      const { repository, client, builder } = setup({ data: row, error: null });

      expect(await repository.findFood(171705)).toBe(row);
      expect(client.from).toHaveBeenCalledWith('foods');
      expect(builder.eq).toHaveBeenCalledWith('fdc_id', 171705);
    });
  });

  describe('upserts', () => {
    it('upsertFood resuelve el conflicto por fdc_id', async () => {
      const { repository, client, builder } = setup({ error: null });
      const food = { fdc_id: 1, description: 'Egg' };

      await repository.upsertFood(food);

      expect(client.from).toHaveBeenCalledWith('foods');
      expect(builder.upsert).toHaveBeenCalledWith(food, {
        onConflict: 'fdc_id',
      });
    });

    it('upsertQuery resuelve el conflicto por query_normalized', async () => {
      const { repository, client, builder } = setup({ error: null });
      const query = {
        query_normalized: 'egg',
        fdc_id: 1,
        expires_at: '2026-12-15T00:00:00.000Z',
      };

      await repository.upsertQuery(query);

      expect(client.from).toHaveBeenCalledWith('food_queries');
      expect(builder.upsert).toHaveBeenCalledWith(query, {
        onConflict: 'query_normalized',
      });
    });
  });

  describe('incrementHit', () => {
    it('llama a la función increment_query_hit con la clave', async () => {
      const { repository, client } = setup({ error: null });

      await repository.incrementHit('egg');

      expect(client.rpc).toHaveBeenCalledWith('increment_query_hit', {
        p_query: 'egg',
      });
    });
  });

  describe('errores de Supabase', () => {
    it.each([
      ['findQuery', (r: FoodCatalogRepository) => r.findQuery('egg')],
      ['findFood', (r: FoodCatalogRepository) => r.findFood(1)],
      [
        'upsertFood',
        (r: FoodCatalogRepository) =>
          r.upsertFood({ fdc_id: 1, description: 'Egg' }),
      ],
      [
        'upsertQuery',
        (r: FoodCatalogRepository) =>
          r.upsertQuery({
            query_normalized: 'egg',
            expires_at: '2026-12-15T00:00:00.000Z',
          }),
      ],
      ['incrementHit', (r: FoodCatalogRepository) => r.incrementHit('egg')],
    ])('%s lanza InternalServerErrorException', async (operation, call) => {
      const { repository } = setup({ data: null, error: dbError });

      const failure = call(repository);

      await expect(failure).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
      await expect(failure).rejects.toThrow(
        `food_catalog.${operation} failed: connection refused`,
      );
    });
  });
});
