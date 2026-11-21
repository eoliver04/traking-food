import { InternalServerErrorException } from '@nestjs/common';
import { MealsRepository } from './meals.repository';

type Result = { data?: unknown; error: { message: string } | null };

/**
 * Doble del cliente de Supabase. Cada `from()` devuelve un builder encadenable
 * que resuelve (con await o con `.single()`) el siguiente resultado de la cola.
 */
const setup = (results: Result[]) => {
  const queue = [...results];
  const builders: Array<Record<string, jest.Mock>> = [];

  const client = {
    from: jest.fn((table: string) => {
      const next = () => Promise.resolve(queue.shift());
      const builder: Record<string, jest.Mock> = {
        table: jest.fn(() => table),
      };
      for (const method of [
        'insert',
        'select',
        'delete',
        'eq',
        'gte',
        'lt',
        'order',
        'limit',
      ]) {
        builder[method] = jest.fn(() => builder);
      }
      builder.single = jest.fn(next);
      builder.maybeSingle = jest.fn(next);
      builder.then = jest.fn((resolve: (value: unknown) => unknown) =>
        next().then(resolve),
      );
      builders.push(builder);
      return builder;
    }),
  };

  return { repository: new MealsRepository(client as never), client, builders };
};

const meal = { user_id: 'user-1', source: 'photo' };
const items = [
  {
    name: 'Arroz',
    grams: 100,
    calories: 130,
    protein: 3,
    carbohydrates: 28,
    fat: 1,
  },
];
const dbError = { message: 'connection refused' };

describe('MealsRepository', () => {
  describe('createMeal', () => {
    it('inserta la comida, sus alimentos con el meal_id y relee el resultado', async () => {
      const saved = { id: 'meal-1', calories: 130, meal_items: [] };
      const { repository, client, builders } = setup([
        { data: { id: 'meal-1' }, error: null },
        { error: null },
        { data: saved, error: null },
      ]);

      expect(await repository.createMeal(meal, items)).toBe(saved);

      expect(client.from.mock.calls.map(([table]) => table)).toEqual([
        'meals',
        'meal_items',
        'meals',
      ]);
      expect(builders[0].insert).toHaveBeenCalledWith(meal);
      expect(builders[1].insert).toHaveBeenCalledWith([
        { ...items[0], meal_id: 'meal-1' },
      ]);
      expect(builders[2].eq).toHaveBeenCalledWith('id', 'meal-1');
    });

    it('lanza 500 si falla la inserción de la comida y no toca los alimentos', async () => {
      const { repository, client } = setup([{ data: null, error: dbError }]);

      await expect(repository.createMeal(meal, items)).rejects.toThrow(
        InternalServerErrorException,
      );
      expect(client.from).toHaveBeenCalledTimes(1);
    });

    it('borra la comida si fallan los alimentos, para no dejarla vacía', async () => {
      const { repository, client, builders } = setup([
        { data: { id: 'meal-1' }, error: null },
        { error: dbError },
        { error: null },
      ]);

      await expect(repository.createMeal(meal, items)).rejects.toThrow(
        /meals\.createMeal\(items\) failed: connection refused/,
      );
      expect(client.from).toHaveBeenLastCalledWith('meals');
      expect(builders[2].delete).toHaveBeenCalled();
      expect(builders[2].eq).toHaveBeenCalledWith('id', 'meal-1');
    });
  });

  describe('listMeals', () => {
    it('filtra por usuario y rango, ordena y limita', async () => {
      const rows = [{ id: 'meal-1', meal_items: [] }];
      const { repository, builders } = setup([{ data: rows, error: null }]);

      const result = await repository.listMeals('user-1', {
        from: '2026-11-20T00:00:00.000Z',
        to: '2026-11-21T00:00:00.000Z',
        limit: 10,
      });

      expect(result).toBe(rows);
      const [builder] = builders;
      expect(builder.eq).toHaveBeenCalledWith('user_id', 'user-1');
      expect(builder.gte).toHaveBeenCalledWith(
        'eaten_at',
        '2026-11-20T00:00:00.000Z',
      );
      expect(builder.lt).toHaveBeenCalledWith(
        'eaten_at',
        '2026-11-21T00:00:00.000Z',
      );
      expect(builder.order).toHaveBeenCalledWith('eaten_at', {
        ascending: false,
      });
      expect(builder.limit).toHaveBeenCalledWith(10);
    });

    it('no aplica filtros de fecha si no se piden', async () => {
      const { repository, builders } = setup([{ data: [], error: null }]);

      await repository.listMeals('user-1', { limit: 50 });

      expect(builders[0].gte).not.toHaveBeenCalled();
      expect(builders[0].lt).not.toHaveBeenCalled();
    });

    it('lanza 500 si Supabase falla', async () => {
      const { repository } = setup([{ data: null, error: dbError }]);

      await expect(
        repository.listMeals('user-1', { limit: 50 }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('findMeal', () => {
    it('busca por id y por usuario', async () => {
      const row = { id: 'meal-1', meal_items: [] };
      const { repository, builders } = setup([{ data: row, error: null }]);

      expect(await repository.findMeal('user-1', 'meal-1')).toBe(row);
      expect(builders[0].eq).toHaveBeenCalledWith('id', 'meal-1');
      expect(builders[0].eq).toHaveBeenCalledWith('user_id', 'user-1');
    });

    it('devuelve null si no existe', async () => {
      const { repository } = setup([{ data: null, error: null }]);

      expect(await repository.findMeal('user-1', 'meal-1')).toBeNull();
    });
  });

  describe('deleteMeal', () => {
    it('borra filtrando por id y por usuario, y dice si borró algo', async () => {
      const { repository, builders } = setup([
        { data: [{ id: 'meal-1' }], error: null },
      ]);

      expect(await repository.deleteMeal('user-1', 'meal-1')).toBe(true);
      expect(builders[0].delete).toHaveBeenCalled();
      expect(builders[0].eq).toHaveBeenCalledWith('id', 'meal-1');
      expect(builders[0].eq).toHaveBeenCalledWith('user_id', 'user-1');
    });

    it('devuelve false si no había ninguna comida que borrar', async () => {
      const { repository } = setup([{ data: [], error: null }]);

      expect(await repository.deleteMeal('user-1', 'meal-1')).toBe(false);
    });
  });
});
