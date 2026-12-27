import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { FoodCatalogRepository } from 'src/food-catalog/food-catalog.repository';
import { FoodRecognitionService } from 'src/food-recognition/food-recognition.service';
import { FoodsRepository } from 'src/foods/foods.repository';
import type { ResolvedFoodResponse } from 'src/foods/dto/food-response.dto';
import { FakeFoodCatalogRepository } from './fake-food-catalog.repository';
import { FakeFoodsRepository } from './fake-foods.repository';
import { E2E_USER_ID, FakeJwtAuthGuard } from './fake-jwt-auth.guard';

/**
 * Tests funcionales e2e de /foods (añadir un alimento a mano).
 *
 * App completa de Nest; se sustituyen Gemini (FoodRecognitionService), la
 * USDA (fetch global), Supabase (repositorios en memoria) y la auth.
 */
describe('FoodsController (e2e)', () => {
  let app: INestApplication<App>;
  let catalog: FakeFoodCatalogRepository;
  let foods: FakeFoodsRepository;
  let describeFoodMock: jest.Mock;

  const realFetch = globalThis.fetch;
  let usdaFetchMock: jest.Mock;

  const banana = {
    fdcId: 173944,
    description: 'Bananas, raw',
    foodCategory: 'Fruits and Fruit Juices',
    foodNutrients: [
      { nutrientName: 'Energy', value: 89, unitName: 'KCAL' },
      { nutrientName: 'Protein', value: 1.1 },
      { nutrientName: 'Carbohydrate, by difference', value: 22.8 },
      { nutrientName: 'Total lipid (fat)', value: 0.3 },
    ],
  };

  beforeEach(async () => {
    catalog = new FakeFoodCatalogRepository();
    foods = new FakeFoodsRepository();
    describeFoodMock = jest
      .fn()
      .mockResolvedValue({ usdaQuery: 'banana raw', isBeverage: false });

    usdaFetchMock = jest.fn().mockImplementation((url: string) => {
      const query = new URL(url).searchParams.get('query');
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({ foods: query === 'banana raw' ? [banana] : [] }),
      });
    });
    globalThis.fetch = usdaFetchMock;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(JwtAuthGuard)
      .useClass(FakeJwtAuthGuard)
      .overrideProvider(FoodCatalogRepository)
      .useValue(catalog)
      .overrideProvider(FoodsRepository)
      .useValue(foods)
      .overrideProvider(FoodRecognitionService)
      .useValue({ describeFood: describeFoodMock })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    globalThis.fetch = realFetch;
  });

  const resolve = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/foods/resolve').send(body);

  it('traduce el nombre con Gemini y calcula los nutrientes de los gramos', async () => {
    const res = await resolve({ name: 'plátano', grams: 150 }).expect(200);

    expect(res.body as ResolvedFoodResponse).toEqual({
      name: 'Plátano',
      usdaMatch: 'Bananas, raw',
      usdaQuery: 'banana raw',
      fdcId: 173944,
      grams: 150,
      calories: 133.5,
      protein: 1.7,
      carbohydrates: 34.2,
      fat: 0.5,
      confidence: 1,
    });
    expect(describeFoodMock).toHaveBeenCalledWith('plátano');
  });

  it('la segunda vez no llama a Gemini ni a la USDA', async () => {
    await resolve({ name: 'plátano', grams: 150 }).expect(200);
    describeFoodMock.mockClear();
    usdaFetchMock.mockClear();

    // Otra forma de escribirlo: misma clave
    const res = await resolve({ name: '  PLATANO ', grams: 100 }).expect(200);

    expect((res.body as ResolvedFoodResponse).calories).toBe(89);
    expect(describeFoodMock).not.toHaveBeenCalled();
    expect(usdaFetchMock).not.toHaveBeenCalled();
  });

  it('un nombre que ya salió en una foto no llama a Gemini', async () => {
    // Lo que deja apuntado el análisis de una foto
    await foods.saveAliases([
      {
        name_normalized: 'platano',
        display_name: 'Plátano',
        usda_query: 'banana raw',
        is_beverage: false,
      },
    ]);

    const res = await resolve({ name: 'plátano' }).expect(200);

    expect(res.body as ResolvedFoodResponse).toMatchObject({
      name: 'Plátano',
      usdaMatch: 'Bananas, raw',
      grams: 100,
      calories: 89,
    });
    expect(describeFoodMock).not.toHaveBeenCalled();
  });

  it('404 si la USDA devuelve un alimento que no tiene que ver', async () => {
    describeFoodMock.mockResolvedValue({
      usdaQuery: 'croquette fried',
      isBeverage: false,
    });
    usdaFetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          foods: [{ ...banana, fdcId: 172475, description: 'Tofu, fried' }],
        }),
    });

    await resolve({ name: 'croqueta' }).expect(404);
    expect(foods.aliases.size).toBe(0);
  });

  it('503 si Gemini falla, sin exponer su error', async () => {
    describeFoodMock.mockRejectedValue(new Error('model overloaded'));

    const res = await resolve({ name: 'plátano' }).expect(503);
    expect(JSON.stringify(res.body)).not.toContain('overloaded');
  });

  it('422 si no es un alimento, y no guarda alias', async () => {
    describeFoodMock.mockResolvedValue(null);

    await resolve({ name: 'destornillador' }).expect(422);
    expect(foods.aliases.size).toBe(0);
  });

  it('404 si la USDA no encuentra nada, y no guarda alias', async () => {
    describeFoodMock.mockResolvedValue({
      usdaQuery: 'xyzfood',
      isBeverage: false,
    });

    await resolve({ name: 'cosa rara' }).expect(404);
    expect(foods.aliases.size).toBe(0);
  });

  it.each([
    [{}],
    [{ name: '' }],
    [{ name: 'a'.repeat(61) }],
    [{ name: 'pan', grams: 0 }],
    [{ name: 'pan', grams: 2001 }],
    [{ name: 'pan', grams: '100' }],
  ])('400 con cuerpo inválido %j', async (body) => {
    await resolve(body).expect(400);
    expect(describeFoodMock).not.toHaveBeenCalled();
  });

  it('sugiere los nombres que el usuario ya guardó, sin repetidos', async () => {
    foods.savedItems.push(
      { userId: E2E_USER_ID, name: 'Avena', fdcId: 1 },
      { userId: E2E_USER_ID, name: 'Leche de avena', fdcId: 2 },
      { userId: E2E_USER_ID, name: 'avena', fdcId: 1 },
      { userId: E2E_USER_ID, name: 'Kiwi', fdcId: 3 },
      { userId: 'otro', name: 'Avena tostada', fdcId: 4 },
    );

    const res = await request(app.getHttpServer())
      .get('/foods/suggestions')
      .query({ q: 'ave' })
      .expect(200);

    expect(res.body).toEqual(['avena', 'Leche de avena']);
  });

  it('no sugiere nada con menos de 2 letras', async () => {
    foods.savedItems.push({ userId: E2E_USER_ID, name: 'Avena', fdcId: 1 });

    const res = await request(app.getHttpServer())
      .get('/foods/suggestions')
      .query({ q: 'a' })
      .expect(200);

    expect(res.body).toEqual([]);
  });
});
