import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { FoodCatalogRepository } from 'src/food-catalog/food-catalog.repository';
import type { MealResponse } from 'src/meals/dto/meal-response.dto';
import { MealsRepository } from 'src/meals/meals.repository';
import { FakeFoodCatalogRepository } from './fake-food-catalog.repository';
import { FakeJwtAuthGuard } from './fake-jwt-auth.guard';
import { FakeMealsRepository } from './fake-meals.repository';

/**
 * Tests funcionales e2e de /meals.
 *
 * App completa de Nest con validación, cálculo nutricional y filtros reales.
 * Solo se sustituye Supabase (repositorios en memoria) y la auth.
 */
describe('MealsController (e2e)', () => {
  let app: INestApplication<App>;
  let catalog: FakeFoodCatalogRepository;
  let meals: FakeMealsRepository;

  const realFetch = globalThis.fetch;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    catalog = new FakeFoodCatalogRepository();
    meals = new FakeMealsRepository();

    // Alimentos ya cacheados por análisis anteriores (valores por 100 g)
    await catalog.upsertFood({
      fdc_id: 171505,
      description: 'Chicken, broilers, breast, meat, cooked',
      calories: 150,
      protein: 27,
      carbohydrates: 0,
      fat: 5,
    });
    await catalog.upsertFood({
      fdc_id: 20444,
      description: 'Rice, white, long-grain, cooked',
      calories: 130,
      protein: 3,
      carbohydrates: 28,
      fat: 1,
    });

    // Guardar una comida no debe llamar a ninguna API externa
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(JwtAuthGuard)
      .useClass(FakeJwtAuthGuard)
      .overrideProvider(FoodCatalogRepository)
      .useValue(catalog)
      .overrideProvider(MealsRepository)
      .useValue(meals)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    globalThis.fetch = realFetch;
  });

  it('guarda la comida recalculando los nutrientes con los gramos del usuario', async () => {
    const res = await request(app.getHttpServer())
      .post('/meals')
      .send({
        mealType: 'lunch',
        items: [
          // El usuario corrigió los gramos; los nutrientes que mande se ignoran
          {
            fdcId: 171505,
            grams: 200,
            name: 'Pechuga de pollo',
            usdaQuery: 'chicken breast grilled',
            confidence: 0.9,
            calories: 1,
          },
          { fdcId: 20444, grams: 50, name: 'Arroz' },
        ],
      })
      .expect(201);

    expect(res.body).toMatchObject({
      mealType: 'lunch',
      source: 'photo',
      foods: [
        {
          name: 'Pechuga de pollo',
          usdaMatch: 'Chicken, broilers, breast, meat, cooked',
          fdcId: 171505,
          grams: 200,
          calories: 300, // 150 kcal/100 g * 200 g
          protein: 54,
          carbohydrates: 0,
          fat: 10,
          confidence: 0.9,
        },
        {
          name: 'Arroz',
          fdcId: 20444,
          grams: 50,
          calories: 65,
          protein: 1.5,
          carbohydrates: 14,
          fat: 0.5,
          confidence: null,
        },
      ],
      totals: { calories: 365, protein: 55.5, carbohydrates: 14, fat: 10.5 },
    });

    expect(meals.meals).toHaveLength(1);
    expect(meals.meals[0]).toMatchObject({
      user_id: 'e2e-user',
      model: 'gemini-3.5-flash-lite',
    });
    expect(meals.meals[0].meal_items[0].usda_query).toBe(
      'chicken breast grilled',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('guarda una comida manual con fecha propia y un alimento sin coincidencia USDA', async () => {
    const res = await request(app.getHttpServer())
      .post('/meals')
      .send({
        source: 'manual',
        eatenAt: '2026-11-20T08:30:00.000Z',
        items: [{ fdcId: null, grams: 30, name: 'Algo casero' }],
      })
      .expect(201);

    expect(res.body).toMatchObject({
      source: 'manual',
      eatenAt: '2026-11-20T08:30:00.000Z',
      foods: [
        { name: 'Algo casero', fdcId: null, usdaMatch: null, calories: 0 },
      ],
      totals: { calories: 0, protein: 0, carbohydrates: 0, fat: 0 },
    });
    expect(meals.meals[0].model).toBeNull();
  });

  it('rechaza (400) un fdcId que no está en el catálogo y no guarda nada', async () => {
    const res = await request(app.getHttpServer())
      .post('/meals')
      .send({ items: [{ fdcId: 424242, grams: 100, name: 'Fantasma' }] })
      .expect(400);

    expect(res.body).toMatchObject({
      statusCode: 400,
      message: 'Unknown fdcId: 424242',
    });
    expect(meals.meals).toHaveLength(0);
  });

  it.each([
    ['sin items', {}],
    ['gramos a cero', { items: [{ fdcId: 20444, grams: 0, name: 'Arroz' }] }],
    ['sin nombre', { items: [{ fdcId: 20444, grams: 10 }] }],
    [
      'mealType inválido',
      { mealType: 'brunch', items: [{ fdcId: 20444, grams: 10, name: 'A' }] },
    ],
  ])('rechaza (400) el cuerpo %s', async (_caso, body) => {
    await request(app.getHttpServer()).post('/meals').send(body).expect(400);
    expect(meals.meals).toHaveLength(0);
  });

  describe('GET /meals', () => {
    const save = (eatenAt: string, user?: string) => {
      const req = request(app.getHttpServer()).post('/meals');
      if (user) void req.set('x-test-user', user);
      return req
        .send({ eatenAt, items: [{ fdcId: 20444, grams: 100, name: 'Arroz' }] })
        .expect(201);
    };

    it('devuelve solo las comidas del usuario, de la más reciente a la más antigua', async () => {
      await save('2026-11-19T12:00:00.000Z');
      await save('2026-11-21T12:00:00.000Z');
      await save('2026-11-20T12:00:00.000Z', 'otro-usuario');

      const res = await request(app.getHttpServer()).get('/meals').expect(200);
      const body = res.body as MealResponse[];

      expect(body.map((meal) => meal.eatenAt)).toEqual([
        '2026-11-21T12:00:00.000Z',
        '2026-11-19T12:00:00.000Z',
      ]);
      expect(body[0].totals.calories).toBe(130);
      expect(body[0].foods[0].name).toBe('Arroz');
    });

    it('filtra por rango de fechas y respeta el límite', async () => {
      await save('2026-11-19T12:00:00.000Z');
      await save('2026-11-20T12:00:00.000Z');
      await save('2026-11-21T12:00:00.000Z');

      const ranged = await request(app.getHttpServer())
        .get('/meals')
        .query({ from: '2026-11-20T00:00:00Z', to: '2026-11-21T00:00:00Z' })
        .expect(200);
      expect((ranged.body as MealResponse[]).map((m) => m.eatenAt)).toEqual([
        '2026-11-20T12:00:00.000Z',
      ]);

      const limited = await request(app.getHttpServer())
        .get('/meals')
        .query({ limit: 1 })
        .expect(200);
      expect(limited.body).toHaveLength(1);
    });

    it.each([
      ['fecha inválida', { from: 'ayer' }],
      ['límite fuera de rango', { limit: 500 }],
      ['límite no numérico', { limit: 'muchos' }],
    ])('rechaza (400) %s', async (_caso, query) => {
      await request(app.getHttpServer()).get('/meals').query(query).expect(400);
    });
  });

  describe('GET /meals/:id', () => {
    const create = async (user?: string): Promise<string> => {
      const req = request(app.getHttpServer()).post('/meals');
      if (user) void req.set('x-test-user', user);
      const res = await req
        .send({ items: [{ fdcId: 20444, grams: 100, name: 'Arroz' }] })
        .expect(201);
      return (res.body as MealResponse).id;
    };

    it('devuelve la comida con sus alimentos y totales', async () => {
      const id = await create();

      const res = await request(app.getHttpServer())
        .get(`/meals/${id}`)
        .expect(200);

      expect(res.body).toMatchObject({
        id,
        foods: [{ name: 'Arroz', grams: 100, calories: 130 }],
        totals: { calories: 130 },
      });
    });

    it('devuelve 404 si es de otro usuario o no existe, y 400 sin UUID', async () => {
      const id = await create('otro-usuario');

      await request(app.getHttpServer()).get(`/meals/${id}`).expect(404);
      await request(app.getHttpServer())
        .get('/meals/00000000-0000-4000-8000-999999999999')
        .expect(404);
      await request(app.getHttpServer()).get('/meals/abc').expect(400);
    });
  });

  describe('lecturas y rate limit', () => {
    it('permite más de 10 lecturas del historial por minuto', async () => {
      for (let i = 0; i < 12; i++) {
        await request(app.getHttpServer()).get('/meals').expect(200);
      }
    });
  });

  describe('DELETE /meals/:id', () => {
    const create = async (user?: string): Promise<string> => {
      const req = request(app.getHttpServer()).post('/meals');
      if (user) void req.set('x-test-user', user);
      const res = await req
        .send({ items: [{ fdcId: 20444, grams: 100, name: 'Arroz' }] })
        .expect(201);
      return (res.body as MealResponse).id;
    };

    it('borra la comida del usuario (204)', async () => {
      const id = await create();

      await request(app.getHttpServer()).delete(`/meals/${id}`).expect(204);

      expect(meals.meals).toHaveLength(0);
    });

    it('devuelve 404 y no borra si la comida es de otro usuario', async () => {
      const id = await create('otro-usuario');

      await request(app.getHttpServer()).delete(`/meals/${id}`).expect(404);

      expect(meals.meals).toHaveLength(1);
    });

    it('devuelve 404 si no existe y 400 si el id no es un UUID', async () => {
      await request(app.getHttpServer())
        .delete('/meals/00000000-0000-4000-8000-999999999999')
        .expect(404);
      await request(app.getHttpServer()).delete('/meals/abc').expect(400);
    });
  });
});
